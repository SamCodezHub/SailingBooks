# Sailing Books

**Sailing Books 1.0.15** is a personal library for reading EPUBs and PDFs, listening to audiobooks, and keeping track of what you have finished. Use the Windows app or Android app, keep books on a device, or use the Online Library to move selected books between devices.

- **Website and downloads:** [sailingbooks.vercel.app](https://sailingbooks.vercel.app)
- **GitHub releases:** [SamCodezHub/SailingBooks releases](https://github.com/SamCodezHub/SailingBooks/releases)

Sailing Books does not include books. Add files you have the right to use.

## Features

### Read and listen

- Open **EPUB** and **PDF** books, plus **MP3, M4A, M4B, WAV, OGG, OPUS, FLAC, and AAC** audio files.
- EPUB reader with scrolling and paginated modes, a table of contents, chapter navigation, saved reading position, and controls for font, size, and line spacing.
- Offline PDF reader with page navigation, zoom, and a saved page position.
- Audiobook player with playback, seeking, skip controls, speed selection, saved time, and chapter navigation when chapter metadata is available in the audio file.
- On Windows, read EPUB text aloud with Kokoro's offline English voices (Heart and Michael) or an available system voice. Read aloud starts from the current reading position, highlights the spoken word, and advances through pages and chapters.
- Bookmarks and notes can point to an EPUB location, PDF page, or audiobook timestamp.
- Choose from nine app themes: Light, Paper, Solar, Mono, Midnight, Dusk, Ocean, Forest, and Ink.

### Organize your shelf

- Add books by opening them in the app or dragging them into the library. New books can stay in **Unsorted** until you organize them.
- Create colored folders, add or edit a folder description, and move books between folders.
- Expand or collapse the **Continue Reading / Listening**, **Unsorted Books**, **Folders**, and **Finished** sections.
- Browse a folder's books and open its reading flowchart to map connections between books.
- Search by title or author. Right-click books and folders for organization actions.

### Continue, finish, and see your stats

- **Continue Reading / Listening** saves a resume point by format: EPUB chapter and position, PDF page, or audiobook time.
- Progress labels show chapter number out of total chapters for EPUBs and chaptered audiobooks, and page number for PDFs.
- Mark a book finished and undo that action later. Finished books appear on a separate shelf; marking a book complete counts its full word total in statistics without moving its saved reading position.
- Statistics include total words, estimated words read, and time in books. Word totals are counted for EPUBs and PDFs; audiobooks do not have a text word count. Words read are estimated from saved progress, and finished books count in full.
- Reading time counts while a reader is visible and the app has focus. When viewing a folder, statistics are scoped to that folder.

### Online Library and account shelves

Online books are private unless they are shared from a Library account. Borrowers download shared books into a local library; they do not read books directly from the online shelf.

| Account shelf | What it is for | Storage |
| --- | --- | --- |
| Personal account — **Your books** | Upload, download, and manage your private online books | 1 GB |
| Borrower — **Library books** | Download books shared by a Library account | Uses the Library account's storage |
| Borrower — **Your books** | Upload and manage the borrower's own private books | 1 GB |
| Library account — **Library books** | Upload books to share with its borrowers | Combined 5 GB Library account quota |
| Library account — **Personal library** | Keep private books separate from the shared shelf | Shares the same combined 5 GB quota |

Reading progress and bookmarks or notes for books linked to an Online Library account sync when the device is online. Standalone local books and their reading data stay on that device. A configured personal admin account can have an increased storage limit; Library accounts keep their 5 GB quota.

The Online Library uses Supabase for accounts and private file storage. You can also pair a computer running Sailing Books to download Online Library books into that computer's local library.

## Get started

### Install and run the Windows app

Download the Windows installer from the [Sailing Books website](https://sailingbooks.vercel.app) or [GitHub Releases](https://github.com/SamCodezHub/SailingBooks/releases). Current Windows build: **1.0.15**. The website's signed Android download remains **1.0.14** until the Android signing key is available.

The desktop library files are stored under `%APPDATA%\Sailing Books\Library`.

### Android

Download the APK from the [Sailing Books website](https://sailingbooks.vercel.app). Sign in to use your Online Library on the app.

### Run from source

Requires Node.js and npm. From the repository root:

```powershell
npm ci
npm start
```

To run the browser companion against a computer's local library:

```powershell
npm run server
```

It serves the companion at `http://localhost:8787` by default while the server is running.

## Build

Build the Windows installer (output is under `dist/`):

```powershell
npm ci
npm run dist -- --publish never
```

Build the static browser client and public website files:

```powershell
npm run build:web
```

The browser client is written to `web/dist`; the public download and 3D website is built under `web/site`.

Build the Android release APK with Android SDK/Gradle tools installed and Android signing configured:

```powershell
npm run apk
```

The generated APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

## The 3D website

The public website is a book-themed, scroll-driven 3D journey. As visitors move through its chapters, the camera travels into the book, through distinct worlds, and back out as the book turns to the next scene. The scenes use instanced details, textured physically based materials, planar sea reflections, emissive bloom, volumetric light, animation, and color grading. The experience also includes a rotatable 3D book view, world navigation, and Windows and Android download buttons.

## Cloud setup and data

For Supabase migrations, Vercel environment variables, private storage, and optional computer pairing, see [`supabase/README.md`](supabase/README.md). Server credentials belong in server environment variables and must not be added to the desktop renderer or public web bundle.

- Online book files are stored in a private Supabase Storage bucket. Personal accounts have a 1 GB quota; Library accounts have one combined 5 GB quota for shared and personal books.
- On Windows, local book files are stored in the Sailing Books data folder. In a standalone browser, local books are kept in that browser profile's IndexedDB. Local files are not uploaded unless you choose to add them to an Online Library.
- EPUB processing and PDF reading run on the device. DRM-protected EPUBs are not supported.

## Development notes

- `npm start` launches the Electron desktop app.
- `npm run server` serves the local-library browser companion.
- `npm run build:web` creates the browser client and public website assets.
- `npm run dist -- --publish never` packages the Windows app.
- `npm run apk` packages the Android app and requires Android build tools and signing configuration.


