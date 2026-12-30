<div align="center">

# Klip-Klop

**Trim YouTube, TikTok and Instagram videos into a short clip or an audio file.**

[![Live](https://img.shields.io/badge/Live-klip.pambudi.dev-111827?style=flat-square)](https://klip.pambudi.dev)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Drizzle ORM](https://img.shields.io/badge/Drizzle%20ORM-MariaDB-003545?style=flat-square)
![yt-dlp + ffmpeg](https://img.shields.io/badge/yt--dlp%20%2B%20ffmpeg-555555?style=flat-square)

[Open the app](https://klip.pambudi.dev) · [Features](#features) · [How it works](#how-it-works) · [Installation](#installation) · [Configuration](#configuration)

</div>

---

Paste a link, set a start and an end, and clip just that part as a video or as audio. Forked from [yt-trimmer](https://github.com/maykbrito/yt-trimmer) by Mayk Brito and rebuilt into a hosted service with accounts, credits and watch links that play inside Discord.

## Features

- **Precise trimming**: set the exact start and end of a clip, or take the whole video.
- **Preview before you clip**: play the source and jump to your range in the built-in player.
- **Video or audio**: MP4 at the resolution you pick, or MP3, M4A, OGG and OPUS.
- **Smart filenames**: generated from the video title, clip length and resolution.
- **Accounts**: cutting and previewing are open to everyone; making a clip needs a Discord login. Google sign-in is built in and can be switched on.
- **Credits**: every account starts with 3 clips. Accounts can be made unlimited or banned.
- **Private history**: each account sees only its own clips. Expired ones stay listed.
- **Clip again**: make exactly the same clip again for a credit, or open its settings in the editor first.
- **Temporary download links**: every clip gets a download link that works until the file expires.
- **Watch links**: accounts that are allowed to can share a finished MP4 clip as `/v/<code>`, a public page that Discord can play in place. The code is random or your own. Change it later and the old link keeps working.
- **Your own storage**: shared clips are kept on your own device through [Protol](https://github.com/GilangPambudi/protol), not on the server. You choose how long each one lives: a day, a week, a month, a custom time or forever.
- **Upload**: accounts that can share can also upload a video file, by dragging it into the upload dialog or choosing it, and clip it in the same editor, or share it whole right away.
- **Announcements**: admins can message everyone or one user, with bonus credits if they like.
- **Link previews**: a generated preview image for Discord, WhatsApp and other apps.

## How it works

1. **Probe.** The server runs yt-dlp on the link to read the video's details and save a small preview, so you can pick a range in the built-in player.
2. **Clip.** On Clip, yt-dlp fetches only the requested section (`--download-sections`) and ffmpeg converts it to the format you chose.
3. **Download.** The file is stored with an expiry time (`retention_hours` in the `config` table) and served through a download link that stops working when the file expires.
4. **Share.** Sharing a clip makes sure it is a web-ready H.264 MP4, makes a thumbnail, sends the file to Protol over the tailnet, checks its SHA-256 and only then deletes it from the server. The watch page streams the video from the device on every play, with range requests, so the device is never opened to the internet. Discord gives a link about 10 seconds and downloads the whole video in that time just to measure it, so its link crawler gets a one-second clip made from the thumbnail; playback in Discord still streams the real video. When the device is offline the page still opens, with the thumbnail and a message.
5. **Account.** Sign-in, credits and download history live in MySQL or MariaDB through Drizzle ORM.

## Installation

### Prerequisites

- [Node.js](https://nodejs.org/) 20.9 or later (22.18 or later to run the tests)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/Installation)
- [ffmpeg](https://ffmpeg.org/download.html), which includes `ffprobe`
- A MySQL or MariaDB database

Klip-Klop does not include `yt-dlp` or `ffmpeg`. Both commands must be installed separately and available on your system `PATH`.

#### Windows

Open PowerShell and install both tools:

```powershell
winget install yt-dlp
winget install --id Gyan.FFmpeg -e
```

Open a new terminal after installation so the updated `PATH` is loaded.

#### Linux (Debian/Ubuntu)

```bash
sudo apt update
sudo apt install ffmpeg pipx
pipx ensurepath
pipx install yt-dlp
```

Open a new terminal after running `pipx ensurepath`.

#### Verify the tools

```bash
ffmpeg -version
yt-dlp --version
```

If either command is not found, fix your `PATH` before starting Klip-Klop.

### Setup

1. Clone or download this repository and open a terminal in it.
2. Install the dependencies:

   ```bash
   npm install
   ```

3. Create an empty database, then copy `.env.example` to `.env` and fill it in (see [Configuration](#configuration)).
4. Create the tables:

   ```bash
   npm run db:migrate
   ```

5. Start the application:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:4200`.

On Windows, `launcher.bat` does steps 2, 5 and 6 for you. The database and `.env` still have to be set up first.

### Configuration

#### Environment (`.env`)

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | MySQL or MariaDB connection, e.g. `mysql://user:password@localhost:3306/klip_klop`. Required. |
| `AUTH_SECRET` | Secret that signs the login session. Generate one with `openssl rand -base64 33`. |
| `AUTH_URL` | Public address of the app, e.g. `https://klip.example.com`, or `http://localhost:4200` in development. |
| `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET` | Discord OAuth2 application. Redirect URL: `<AUTH_URL>/api/auth/callback/discord`. |
| `DISCORD_BOT_TOKEN` | Bot token of the same Discord application. Optional: refreshes profile pictures every hour; without it they only update at login. The bot does not need to join any server. |
| `AUTH_GOOGLE_ENABLED` | `true` to offer Google sign-in as well. Off by default. |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google OAuth client. Redirect URL: `<AUTH_URL>/api/auth/callback/google`. |
| `YT_DLP_COOKIES` | Path to a Netscape cookie file for YouTube, for a server that gets "Sign in to confirm you're not a bot". Optional. Admins can replace the file from `/config` (Settings → YouTube cookies). |

If `AUTH_SECRET` is left empty, sign-in is switched off completely: anyone who can reach the app can download, without credits. That suits a private machine only. In production (`npm start`) the app refuses to run without `AUTH_SECRET` unless `ALLOW_NO_AUTH=true` is set.

#### Admin page (`/config`)

Accounts with `admin` set to `1` get a Config entry in the avatar menu. With sign-in off, the page is open on the local machine. Its tabs:

- **Settings**: maintenance, YouTube cookies, yt-dlp and the site settings below.
- **Proxies**: the proxy list. Drag a row to change the order; it saves on drop.
- **Users**: search, sort and filter accounts, set credits, unlimited, admin, sharing and ban, and open one account's clip history.
- **Clips**: every clip by every account: who made it, the source link, the range, the format, and how often the file was downloaded (counted since 1.1.0, download links included). Shared clips also show their watch link, views and expiry.
- **News**: announcements for everyone or one user. Each opens once as a dialog and stays behind the bell in the editor, until its end date or until you turn it off. Announcements are never deleted, so the list keeps a record of every bonus, and one that is off can be turned on again without paying the bonus twice. Bonus credits are added right away. An announcement to everyone with a bonus reaches the accounts that exist at that moment, except unlimited, banned and held ones.
- **Blocked**: blocked IPs.

Proxies are tried top to bottom for the platforms each one is set for. When one fails with a block or connection error, the next takes over; with none switched on, the server goes direct. Use HTTP proxies: ffmpeg cuts clips over HTTP only, so a SOCKS proxy works for full downloads alone. The Test button reports the exit IP and cuts two seconds of a YouTube video through the proxy.

The yt-dlp section in the Settings tab shows the installed and newest stable versions, updates to stable or nightly, and rolls back to the version before the last update. Its test loads a link with the same cookies and proxies as the editor and shows the real error with a hint on what to try. Updating and rolling back work on a Linux server only, and need passwordless `sudo` when the app cannot write to the folder yt-dlp is in. Other apps that use the same yt-dlp get the new version too.

#### Sharing and storage

Sharing is off until you set it up, and accounts that may not share see no difference.

1. In Protol, open the **Storage** tab, turn on **Serve files** and copy the access token. The server running Klip-Klop must be on the same tailnet and on Protol's list of allowed devices.
2. On `/config`, Settings → Storage, pick the device (it is read from the Proxies list, or type another address), paste the token, press **Test**, then **Save**. Each section on the page saves on its own.
3. On `/config`, Users, turn on sharing for each account that may use it.

Sharing is free; a credit is only used by Clip. A shared clip has one copy, on your device: if you delete it there or uninstall Protol, it is gone. Expired and deleted clips are removed from the device every 10 minutes, and a delete is retried until the device is back online. Views are counted once per IP address per 30 minutes; only a hash of the address is kept, for 24 hours.

#### Site settings (`config` table)

Editable on `/config` or by hand. These take effect without a restart:

| name | value | meaning |
|---|---|---|
| `default_height` | `720`, `1080`, ... or `max` | Resolution preselected for a new video: the best one at or below this |
| `default_theme` | `mono` or `neon` (light or dark to match the visitor's device), or a fixed `mono-light`, `mono-dark`, `neon-light`, `neon-dark` | Theme for visitors who have not picked one |
| `retention_hours` | a positive number | Hours before a finished download is deleted |
| `instagram_sessionid` | the `sessionid` cookie of a logged-in Instagram account | Lets the server load Instagram posts that need a login; leave the row out to go without |
| `storage_url` | `proxy:<id>` (port 8889 on the same device as that proxy) or `http://100.x.y.z:8889` | Address of the Protol storage; leave the row out to turn sharing off |
| `storage_token` | the access token from Protol | Sent with every storage request |
| `upload_max_mb` | a whole number, default `500` | Largest video file that can be uploaded |
| `share_default_lifetime` | `1d`, `7d`, `30d`, `forever`, or any number with `h` or `d` | Lifetime preselected when sharing, default `7d` |

A missing or invalid value falls back to `max`, `mono` and `24`.

Abuse limits, also on `/config`. Unlimited and admin accounts skip all of them except the free disk check:

| name | default | meaning |
|---|---|---|
| `preview_max_mb_guest` | `50` | Largest TikTok or Instagram preview a signed-out visitor can load |
| `preview_max_mb` | `200` | The same for signed-in accounts |
| `preview_dir_max_mb` | `2000` | Total size of the preview folder; the oldest previews go first |
| `info_per_10min_guest` | `10` | Video loads per 10 minutes for one signed-out IP |
| `info_per_10min_member` | `30` | Video loads per 10 minutes for one signed-in account |
| `max_jobs` | `3` | Loads and downloads running at once on the whole server |
| `min_free_disk_gb` | `5` | Below this much free disk, loads and downloads are refused for everyone |
| `max_clip_minutes` | `10` | Longest clip a limited account can download; an open End counts to the end of the video |
| `download_timeout_minutes` | `10` | A limited account's download is stopped after this long, and the credit comes back |
| `download_max_mb` | `500` | Largest whole-video download for a limited account (cut clips are bounded by length instead) |

A limited account also runs one download at a time, cannot download live streams, and its download stops when the tab is closed.

#### Maintenance and blocked IPs

The Settings tab on `/config` has a maintenance switch with an optional message. While it is on, visitors get a maintenance page and every load, download, preview, download link and watch link answers 503. Admin accounts keep using the site, and the page has an Admin log in button.

The Blocked tab blocks an IP for a number of hours (24 by default). A blocked IP gets 403 on the same routes. Admin accounts are never blocked. One IP can be shared by many people, so keep blocks short.

Loads, logins, sign-ups, downloads, failed downloads and rate-limit hits are logged with the visitor's IP in the `events` table for 30 days. The Users tab shows each account's last login IP.

#### Internal API

For a bot on the same machine. Every call needs `Authorization: Bearer <INTERNAL_API_TOKEN>` (at least 32 characters in `.env`), and anything that came through the reverse proxy gets 404.

| Route | Does |
|---|---|
| `POST /api/internal/fetch` | `{"url": "...", "audio": true}`: returns the whole media file, up to 200 MB |
| `GET /api/internal/maintenance` | Maintenance status |
| `POST /api/internal/maintenance` | `{"on": true, "message": "optional"}` switches maintenance |
| `GET /api/internal/anomalies` | `ok`, a list of `alerts`, free disk and running jobs. Tune with `?minutes=10&signups=3&loads=40&failed=5` |

Loads by signed-out and limited accounts stop after 3 minutes, and a load stops as soon as the visitor closes the tab.

#### Accounts (`users` table)

An account is created the first time someone logs in.

- `credits`: clips left. Starts at 3 and never refills; edit the number to top an account up.
- `credits_held`: set on a Discord account younger than `min_account_age_days` (90 by default, `0` turns it off, read from the account ID). It starts with 0 credits, and its starting credits are added on the first login after it is old enough. Editing its credits on `/config` clears the hold.
- `unlimited`: set to `1` to stop charging the account.
- `can_share`: set to `1` to let the account share clips and upload videos.
- `banned`: set to `1` to block its downloads.
- `admin`: set to `1` to open `/config` for the account.

### After an update

Run `npm run db:migrate` again whenever the `drizzle/` folder has new files.

The version lives in `package.json` and shows in the Profile dialog and at the bottom of `/config`. Raise it there with every release.

## Development

```bash
npm test          # filename, config and (with DATABASE_URL set) account, announcement and sharing tests
npx tsc --noEmit  # typecheck
npm run lint      # eslint
```

The account tests use the database in `DATABASE_URL`. They create throwaway `test:` accounts and remove them afterwards.

## Tech Stack

- [Next.js 16](https://nextjs.org/) with the App Router, React 19
- Tailwind CSS v4 and shadcn/ui
- [Auth.js](https://authjs.dev/) for Discord and Google sign-in
- [Drizzle ORM](https://orm.drizzle.team/) on MySQL or MariaDB
- yt-dlp and ffmpeg for downloading and video processing

## Project Structure

- `src/app`: pages and API routes.
- `src/components`: the editor UI.
- `src/lib`: downloading, file naming, download links, sharing, the storage client and the database layer (`src/lib/db`).
- `drizzle`: database migrations.
- `scripts`: tests and the server deploy script.
- `assets/fonts`: IBM Plex Mono, used for the link preview image.
- `download`: finished downloads, uploads waiting to be clipped (24 hours) and thumbnails of shared clips. Not committed.
- `DESIGN.md`: the design rules.

## License

This project is licensed under the MIT License. IBM Plex Mono is licensed under the SIL Open Font License (`assets/fonts/OFL.txt`).

## Acknowledgements

This project is a fork of [yt-trimmer](https://github.com/maykbrito/yt-trimmer) by [Mayk Brito](https://github.com/maykbrito).
