// 公開排行榜的設定：放到公開網址（GitHub Pages）時，填上 Supabase 專案的網址和公開金鑰（anon key）。
// 公開金鑰本來就是給網頁用的，可以放這裡；千萬不要放 service_role（祕密金鑰）。
// 兩個都空著＝不用公開榜（在 Claude 頁面裡就用頁面自己的資料庫）。
export const 公開榜 = { 網址: '', 公開金鑰: '' };
