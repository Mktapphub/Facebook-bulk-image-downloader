# FB Photo to PDF

**Facebook bulk image downloader and PDF tool.**

![Version](https://img.shields.io/badge/version-1.3.2-0866ff)
![React](https://img.shields.io/badge/React-18-0866ff)
![Vite](https://img.shields.io/badge/Vite-5-0866ff)

Collect the photos from a Facebook post, arrange them, and save them as one PDF or a ZIP of images. It runs in your browser, and your photos are never uploaded to a server.

## Features

- One-click bookmark that collects the photos of a single post
- Download as PDF (best quality or smaller file; fit-to-photo or A4 pages)
- Download all images as a ZIP, numbered in page order
- Names the PDF and ZIP after the post caption, and you can edit the name
- Add your own files by picking or dragging them in
- Select, delete and reorder pages before saving
- Progress bar and a layout for desktop and phone

## How to use

1. **Set up once:** drag the **FB Photo to PDF** button to your bookmarks bar. You can also click it to copy the code, then paste it as the address of a new bookmark.
2. **Open the post** on Facebook and keep it in view.
3. Click the **FB Photo to PDF** bookmark, wait for the photos to be collected, then press **Send to PDF tool**.
4. Review the pages, then choose **Download PDF** or **Download all images**.

After updating the app, delete the old bookmark and add it again. The bookmark stores its own copy of the code.

## Limitations

- On phones, the bookmark only collects the photos visible in the post. Save the rest and add them with **Add files**.
- The collector depends on Facebook's page layout, so a Facebook update can break it.
- Only collect and share photos that you have permission to use.

## Development

Requires Node.js 18 or later.

```bash
npm install
npm run dev       # local development server
npm run build     # production build in dist/
npm run preview   # preview the production build
```

## Deploy

Import the GitHub repository in Vercel or Netlify. The build settings are read from `vercel.json` or `netlify.toml` (build command `npm run build`, output directory `dist`).

`package.json` must be at the top of the repository. If it is inside a folder, set that folder as the **Root Directory** (Vercel) or **Base directory** (Netlify).

If you move the app to a new web address, add the bookmark again from that address.

## Project structure

```text
src/
  App.jsx              # interface and photo list
  index.css            # theme and layout
  main.jsx             # entry point
  utils/
    bookmarklet.js     # Facebook photo collector
    pdfExport.js       # PDF export
    zipExport.js       # ZIP export
    fileName.js        # caption to file name
```

## Changelog

### 1.3.2 (2026-12-27)

**Added**
- Netlify setup (`netlify.toml`)

**Changed**
- PDF and ZIP libraries load only when you download, so the page opens faster
- Long-term caching for built files on Vercel and Netlify

### 1.3.1 (2026-12-27)

**Fixed**
- Caption not found on some post layouts; added fallbacks for plain text, the photo viewer and the tab title
- The popup on Facebook now shows the caption it read

### 1.3.0 (2026-12-27)

**Added**
- PDF and ZIP files are named after the post caption, trimmed to 60 characters
- Editable **File name** box

### 1.2.0 (2026-12-27)

**Added**
- Download all images as a ZIP
- Select, delete and reorder pages
- Drag-and-drop upload and progress bar
- Popup on Facebook showing how many photos were found
- "Facebook bulk image downloader and PDF tool" tagline

**Changed**
- New three-step interface with a blue theme
- Plus Jakarta Sans font, bundled with the app
- Bookmark is now named **FB Photo to PDF**

**Fixed**
- The same batch of photos being added many times
- The collector continuing past the post into other photos
- Better detection of which post is on screen

### 1.1.0

- Restored the photo handoff from the bookmark to the app, with duplicate removal by photo ID
- Fixed link validation and reporting of blocked images
- More reliable image loading during PDF export
