export function siteUrl(path: string) {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin = process.env.SITE_URL
    || (productionHost ? `https://${productionHost}` : `http://localhost:${process.env.PORT || 3000}`);
  return new URL(path, origin).href;
}
