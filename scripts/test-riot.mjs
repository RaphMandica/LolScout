import fs from "fs";

const env = fs.readFileSync(".env", "utf8");
const key = env.match(/RIOT_API_KEY=(.*)/)?.[1]?.trim();
if (!key) {
  console.log("RIOT_API_KEY missing");
  process.exit(1);
}
console.log("Key length:", key.length, "starts RGAPI:", key.startsWith("RGAPI-"));

const { gameName, tagLine } = { gameName: "Elaster", tagLine: "EUW23" };
const url = `https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
const res = await fetch(url, { headers: { "X-Riot-Token": key } });
console.log("Status:", res.status);
console.log(await res.text());
