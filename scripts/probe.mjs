const U="https://bulbapedia.bulbagarden.net/w/api.php?action=parse&prop=wikitext&format=json&formatversion=2&page=";
const UA={"user-agent":"PokeAlex/1.0 (outil perso; github.com/Velkair/PokeAlex)"};
for (const p of ((process.env.PAGES||"")||"List_of_Japanese_Pokémon_Trading_Card_Game_expansions|Promo_Card_Pack_25th_Anniversary_Edition_(TCG)").split("|")) {
  const r=await fetch(U+encodeURIComponent(p),{headers:UA});
  const t=await r.text();
  console.log("=====",p,r.status,t.length);
  let w=t; try{w=JSON.parse(t).parse.wikitext}catch{}
  console.log(w.slice(0,+(process.env.N||6000)));
}
