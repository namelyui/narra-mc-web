# NarraMC Web (Phone & PC Edition)

A lightweight, zero-dependency 3D voxel game website built so **players' own phones and PCs do the heavy work**—letting you host and scale for **\$0** with no Vercel limits.

- **Phone + PC Controls:** Virtual thumb joystick + touch look/break/place buttons on phones; mouse + `WASD` on PC.
- **Separate Accounts & Saved Worlds:** Saves directly on each player's own device (`IndexedDB`) when hosted statically, with **Export / Import** backup files (or server-side saves when running `node server.js`).
- **Phone-to-Phone P2P Multiplayer:** One friend clicks **Host P2P World** (shares a 6-letter Room Code) and friends join directly peer-to-peer.
- **100% Original Procedural Textures:** Safe to host publicly.

---

## Run Locally on Your PC
Double-click `start.bat` (or run `node server.js`), then open:
`http://localhost:3000`

---

## Deploy Free & Unlimited on Cloudflare Pages (Recommended, No Credit Card)
1. Push this `narra-mc-web` folder to a GitHub repository.
2. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Set:
   - **Build command:** *(leave empty)*
   - **Build output directory:** `public`
4. Click **Save and Deploy**.
   - Cloudflare automatically serves `public/` with **unlimited free bandwidth** and deploys `functions/api/signal.js` so 6-letter P2P room codes work right away!
   - Never sleeps, no credit card needed.

---

## Other Free Hosting Options (Full Node Server Mode)
- **Hugging Face Spaces:** Docker Space using `Dockerfile` (2 CPUs / 16 GB RAM free, port `7860`).
- **Render:** Free Web Service using `render.yaml` (`node server.js`).
- **Koyeb:** Free Nano service using `Dockerfile`.
