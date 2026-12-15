# PEG — Seeker Market Terminal

PEG is an Android-first Solana market terminal for Seeker. Discover Solana pools in Radar, inspect token and holder
signals in X-Ray, and prepare Jupiter swaps that are signed by the connected mobile wallet.

## Technologies

- [@solana/kit](https://www.solanakit.com/)
- [@wallet-ui/react-native-kit](https://wallet-ui.dev/)
- [Expo](https://expo.dev)
- [HeroUI Native](https://heroui.com/docs/native)
- [Uniwind](https://uniwind.dev/) (Tailwind CSS for React Native)

## Screenshots

| Radar                                                           | X-Ray                                              | Swap                                             |
| --------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------ |
| ![Radar live pool market and chart](docs/screenshots/radar.png) | ![X-Ray token analysis](docs/screenshots/xray.png) | ![Jupiter swap quote](docs/screenshots/swap.png) |

## What PEG adds (December 1, 2026 onward)

This project extends the Solana wallet template with PEG's live market terminal: Radar pool discovery and 24-hour
charts, X-Ray token risk and holder analysis, token logos, and Jupiter Swap V2 order/sign/execute flow. The Seeker
wallet remains the authority for connections and signatures.

## Included wallet flows

- Connect and disconnect a mobile wallet.
- Read the connected account balance and recent activity for the selected cluster.
- Show the connected wallet's primary `.skr` domain and a "Seeker verified" badge when it holds a Seeker Genesis Token.
- Sign a message with the connected account.
- Sign a memo transaction.
- Sign a Solana Sign-In payload.
- Sign and submit a memo transaction after checking the connected account can pay the transaction fee.

## Get started

1. Install dependencies and create your local environment file.

   ```bash
   npm install
   ```

   PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Run the web preview or build and run the Android app.

   ```bash
   npm run web
   ```

   ```bash
   npm run android
   ```

The live browser preview is at <https://peg-app-preview.vercel.app/>. It shows the app interface and public market
data; native wallet connection and signing require Android with a compatible Mobile Wallet Adapter wallet.

## How CoinGecko is used

PEG reads live Solana pool, token, and OHLCV chart data from CoinGecko's GeckoTerminal API through the server-side
`/api/cg` proxy. The proxy keeps provider configuration off the client and uses the free public endpoint by default.
`COINGECKO_API_KEY` is optional and server-side only for CoinGecko Pro; never put it in app code or an
`EXPO_PUBLIC_` variable. Some new or inactive pools may not have chart candles available from the provider.

## How Solana is used

`@solana/kit` reads Solana account and cluster data. On Android, `@wallet-ui/react-native-kit` connects through
Mobile Wallet Adapter. Users approve wallet access, message/sign-in requests, and transactions in their wallet.
PEG also checks the connected address for a primary `.skr` domain and Seeker Genesis Token. Jupiter provides swap
orders; the connected wallet signs before PEG submits the signed order for execution.

## Market-data proxy and environment

The mobile app calls the server-side proxy. It uses the public GeckoTerminal API by default, so no API
key is required. If you have a CoinGecko Pro key, you can optionally set it on the server to use the
Pro API. Never put that key in `src/`, `app.json`, or an `EXPO_PUBLIC_` variable.

1. Set `EXPO_PUBLIC_PROXY_URL` to the complete public proxy URL, including `/api/cg`; `.env.example` points to the
   hosted PEG proxy.
2. Optionally set `COINGECKO_API_KEY` or `JUPITER_API_KEY` as server-side environment variables in your proxy
   deployment. Do not add either key to the Expo environment or commit it. The public GeckoTerminal and Jupiter
   endpoints work without keys.
3. Deploy the proxy using the included adapters. The Vercel site serves
   `site/api/cg.ts` at `/api/cg`; Cloudflare Workers can use `backend/worker.ts` as the
   entry point, with `backend/api/cg.ts` forwarding to the same handler.
   - Vercel: deploy from the `site` directory with `vercel --prod`.
   - Cloudflare: deploy with `npx wrangler deploy backend/worker.ts`.
   - Add `COINGECKO_API_KEY` or `JUPITER_API_KEY` as a server-side Vercel environment variable or
     Cloudflare secret if you need those providers' higher service limits.

The proxy supports `?route=trending`, `?route=new`, and
`?route=token&mint=<SOLANA_MINT>`. Token responses combine GeckoTerminal market data with Jupiter
verification, authority, holder-share, and organic-score signals. Successful responses include a 20-second shared-cache
header and permissive CORS headers.

## Android release build

Generate the native Android project and build a release APK:

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

On Windows, run `.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a` from the
`android` directory.
The release APK is written under `android/app/build/outputs/apk/release/`.
For direct Seeker installation, download the [PEG Android test APK](https://github.com/indueth/peg-seeker-terminal/releases/download/v0.1.0/peg-seeker.apk).
This current APK is debug-signed for sideload testing; it is not a production-signed store submission.

This template depends on native modules and `expo-dev-client`, so use a development build instead of Expo Go.

## PEG website and app preview

The product website is in `site/`. Its primary action opens the live browser preview, which embeds the real React Native
app interface in a phone frame. The website's download button points to the installable APK linked above.

```js
window.PEG_CONFIG = {
  apkUrl: 'https://github.com/indueth/peg-seeker-terminal/releases/download/v0.1.0/peg-seeker.apk',
}
```

Deploy the static site to Vercel from the site directory:

```bash
cd site
npx vercel
npx vercel --prod
```

The preview uses live pool data from GeckoTerminal through the same server-side proxy as the native app. Wallet connection and signing remain available only in the Android app. No mock pool data is used.

Rebuild and publish the app preview after changing the Radar screen:

```bash
npm run preview:build
npx vercel deploy dist/app-preview --prod --yes --project peg-app-preview
```

Swaps use Jupiter Swap V2's `/order` and `/execute` endpoints. The app requests an order,
has the connected MWA wallet sign its transaction, then submits the signed transaction for
execution. Requests use Jupiter's keyless rate limit; do not put a Jupiter API key in the app.

You can start developing by editing the files inside the `src` directory. Expo Router routes live in `src/app`, and
feature code lives in `src/features`.

## Demo video

The browser preview cannot demonstrate native wallet approval. A public video showing the complete connect/sign flow
must be recorded on a Seeker/Android device or emulator with a test wallet before this submission is complete.

## Wallet and network notes

- Devnet and Testnet have default RPC URLs. Localhost and Mainnet are disabled until you add an RPC URL in
  Settings > Cluster.
- `.skr` domain and Seeker Genesis Token lookups always use mainnet through the public Solana RPC.
- The sign-and-send demo creates a Memo Program transaction and checks the wallet balance for the estimated fee.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Solana documentation](https://solana.com/docs): Learn how to build on Solana.
- [Solana Kit documentation](https://www.solanakit.com/): Learn how to use the JavaScript SDK for Solana.
- [Uniwind documentation](https://uniwind.dev/): Learn how to style your app with Tailwind CSS.
- [Wallet UI documentation](https://wallet-ui.dev/): Learn how to build wallet-enabled Solana apps on web and mobile.
