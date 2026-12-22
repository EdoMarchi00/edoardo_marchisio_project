# Deploy

The site is live at https://between-roofs.vercel.app, without a site key yet: steps 3 to 5 are left. It runs on Vercel, which sets `x-real-ip` with the visitor's address, the header the rate limit reads. Any Node.js host works if it sets a header of its own: name it in `TRUSTED_IP_HEADER`.

1. Create a GitHub repository and push `main`.
2. On https://vercel.com/new, import the repository. The defaults are right: it is a Next.js project with no database. Choose the project name, since it becomes the address.
3. Get the site key for that address. It needs your TensorPass login:
   ```
   npx @tensorpass/aiconnect site-key <name>.vercel.app
   ```
   The docs do not say if a hosting subdomain is accepted. If it is refused, use a domain of your own. The site works without a key, but visitors then get no free answers.
4. In the project's environment variables, for Production, set:
   - `SITE_URL`: the full address, such as `https://<name>.vercel.app`. Without it the site uses the address Vercel gives it
   - `NEXT_PUBLIC_TENSORPASS_SITE_KEY`: the `tpk_...` key. It is public by design.
5. Deploy again: both values are read at build time or at start.
6. Check the live site:
   - Open `/` and `/object/pleiades`. The console shows no error.
   - Ask the three suggested questions by hand. Free answers need a real person's click.
   - Sign in with TensorPass once. The window must close by itself.
   - Run `BASE=https://<address> PRODUCTION=1 npm run test:chat`.
7. Put the address in `README.md` and in the reply.

To appear in TensorPass Explore, add `public/.well-known/tensorpass-site.txt` with the line `tensorpass-key=<key>`.
