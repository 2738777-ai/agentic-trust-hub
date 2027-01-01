// 配單試算：一家店、一個預算、剛好幾個、照喜歡的順序排。只算，不下單、不付款、不查庫存。
// 計算程式由 ChatGPT 寫（2027-01-01 交接包 UniversalSocket_FeasibleOrder_v1），Claude 另外用暴力窮舉對過（tests/配單.mjs）。
// 對外入口在 worker/配單.js。
// Universal Socket | single-merchant, read-only order planner. Integer hundredths only.
// The ordered item list IS the caller's allow-list. This is not payment authority.
export const NAME = 'find_feasible_order';
export const DESCRIPTION = 'Plan one exact quantity at one merchant. Include ONLY permitted items, in preference order. Maximize the quantity of each in that order while the rest still fit. Use integer hundredths of one currency for every price and the entire budget, including fixed fees. Omit unknown fees, never assume zero. Returns an estimate or the reason it cannot fit. No lookup, purchase, payment or authorization.';
const int = (minimum, maximum,description) => ({type:'integer',minimum,maximum,description});
const id = description => ({type:'string',minLength:1,maxLength:64,description});
export const schema = {
  type:'object', additionalProperties:false,
  required:['merchantId','currency','quantity','budgetCents','items'],
  properties:{
    merchantId:id('One merchant ID, no personal details.'),
    currency:{type:'string',enum:['USD','TWD','EUR','GBP','HKD','SGD','CAD','AUD'],description:'All amounts in the same currency. No exchange.'},
    quantity:int(1,500,'Exact total unit count.'),
    budgetCents:int(0,10000000000,'Maximum total including fixed fees. 10000 means 100.00.'),
    feeCents:int(0,10000000000,'Total fixed fees, tax and shipping in hundredths. Supply zero only if known.'),
    items:{type:'array',minItems:1,maxItems:20,description:'Only interchangeable units the visitor allows, most preferred first.',items:{
      type:'object',additionalProperties:false,required:['sku','unitCents','maxQty'],
      properties:{sku:id('Unique item ID in this shop.'),unitCents:int(0,100000000,'Unit price in hundredths.'),
        minQty:int(0,500,'Minimum required. Default zero.'),maxQty:int(0,500,'Maximum offered and permitted quantity, capped at 500.')}
    }}
  }
};
function bad(v,s,path='input'){
  if(s.type==='object'){
    if(!v || typeof v!=='object' || Array.isArray(v))return path;
    for(const k of Object.keys(v))if(!Object.hasOwn(s.properties,k))return path+'.unknownField';
    for(const [k,shape] of Object.entries(s.properties)){
      if(!Object.hasOwn(v,k)){ if(s.required.includes(k))return path+'.'+k; continue; }
      const problem=bad(v[k],shape,path+'.'+k); if(problem)return problem;
    }
  }else if(s.type==='array'){
    if(!Array.isArray(v)||v.length<s.minItems||v.length>s.maxItems)return path;
    for(let i=0;i<v.length;i++){const problem=bad(v[i],s.items,path+'['+i+']'); if(problem)return problem}
  }else if(s.type==='integer'){
    if(!Number.isSafeInteger(v)||v<s.minimum||v>s.maximum)return path;
  }else if(typeof v!=='string'||!v||v.trim()!==v||v.length>64||/[\u0000-\u001f\u007f]/u.test(v)||(s.enum&&!s.enum.includes(v)))return path;
}
export function find_feasible_order(input){
  const base={version:'1.0',estimateOnly:true,ordered:false,plan:null};
  const invalid=field=>({...base,status:'invalid_input',field});
  const problem=bad(input,schema);
  if(problem)return invalid(problem);
  const {merchantId,currency,quantity,budgetCents,feeCents,items}=input;
  if(new Set(items.map(x=>x.sku)).size!==items.length)return invalid('items.duplicateSKU');
  if(items.some(x=>(x.minQty??0)>x.maxQty))return invalid('items.minQty');
  const info={...base,merchantId,currency,quantity,budgetCents,feeCents:feeCents??null};
  const min=items.map(x=>x.minQty??0);
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const capacity=sum(items.map(i=>i.maxQty));
  if(sum(min)>quantity)return {...info,status:'minimum_conflict',excessUnits:sum(min)-quantity};
  if(capacity<quantity)return {...info,status:'supply_short',missingUnits:quantity-capacity};
  if(feeCents===undefined)return {...info,status:'needs_fee',field:'feeCents'};
  // All price additions are exact integers. Even the largest possible total is < 2^53.
  const unit=items.map(x=>x.unitCents), room=items.map((it,i)=>it.maxQty-min[i]);
  const byCost=items.map((x,i)=>i).sort((a,b)=>unit[a]-unit[b]||a-b);
  const mandatory=sum(min.map((n,i)=>n*unit[i]));
  // Minimal cost to fill the remaining units from a suffix, after all minima are reserved.
  function floorCost(start,count){
    let cost=0;
    for(const i of byCost){
      if(i<start)continue;
      const n=Math.min(room[i],count);
      count-=n;cost+=n*unit[i];
      if(!count)break;
    }
    return count?Infinity:cost;
  }
  let left=quantity-sum(min),cost=mandatory+feeCents;
  const cheapestCents=cost+floorCost(0,left);
  if(cheapestCents>budgetCents)return {...info,status:'over_budget',cheapestCents,shortfallCents:cheapestCents-budgetCents};
  const counts=min.slice();
  for(let i=0;i<items.length&&left;i++){
    // Largest permitted count whose cheapest possible completion still fits.
    for(let n=Math.min(left,room[i]);n>=0;n--){
      if(cost+n*unit[i]+floorCost(i+1,left-n)>budgetCents)continue;
      counts[i]+=n;left-=n;cost+=n*unit[i];break;
    }
  }
  if(left||cost>budgetCents||sum(counts)!==quantity)throw Error('Incomplete plan');
  const lines=items.map(({sku,unitCents},i)=>({sku,unitCents,quantity:counts[i],lineCents:unitCents*counts[i]})).filter(l=>l.quantity>0);
  return {...info,status:'fit',cheapestCents,plan:{lines,subtotalCents:cost-feeCents,totalCents:cost,remainingCents:budgetCents-cost}};
}
