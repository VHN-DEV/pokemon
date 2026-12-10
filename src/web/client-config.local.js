
/*** Local integration (appended by scripts/build-site.ps1; upstream file is untouched) ***/
// Serve every client resource (sprites, icons, data) from this local server instead of
// play.pokemonshowdown.com. Dex.resourcePrefix is computed from Config.routes.client.
Config.routes.client = location.host + '/__CLIENT_MOUNT__';
Config.routes.dex = location.host;
