# FB Photo to PDF

Client-side React + Vite app for binding Facebook post photos into a PDF with no server uploads.

## How it works

- The **Grab photos** bookmark finds the post on screen, steps through its photos, and stops when the viewer leaves the post or reaches the post's photo count.
- The batch is sent to the tool once (acknowledged by the app); duplicate photos are ignored.
- After updating the app, delete the old bookmark and add the new one.
- On phones the bookmark only collects the thumbnails visible in the post.

## Deploy to Vercel

- Build command: `npm run build`
- Output directory: `dist`
