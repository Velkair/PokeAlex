const B="https://bulbapedia.bulbagarden.net/w/api.php?format=json&formatversion=2&";
const UA={"user-agent":"PokeAlex/1.0 (outil perso; github.com/Velkair/PokeAlex)"};
for (const q of (process.env.PAGES||"").split("§").filter(Boolean)) {
  const r=await fetch(B+q,{headers:UA}); const t=await r.text();
  console.log("=====",q,r.status,t.length); console.log(t.slice(0,+(process.env.N||6000)));
}
