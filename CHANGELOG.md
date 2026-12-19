# Changelog

## [0.17.1](https://github.com/miha53cevic/lens/compare/v0.17.0...v0.17.1) (2026-12-19)


### Bug Fixes

* a dragged tab passes a narrower one at the strip's end: its leading edge, not its middle, crossing the other's middle moves it ([843ffc2](https://github.com/miha53cevic/lens/commit/843ffc285c03cd84e2a6faa2b8fc9e7090ffc8d7))
* drag a tab along the app's strip to move it; the order is kept and ⌘1–⌘9 follow it ([567dd71](https://github.com/miha53cevic/lens/commit/567dd71a840fdf56c7bca2771904e2723e02d72c))

## [0.17.0](https://github.com/miha53cevic/lens/compare/v0.16.0...v0.17.0) (2026-12-12)


### Features

* the app checks for updates once a day, with a switch on the App page ([3879c17](https://github.com/miha53cevic/lens/commit/3879c170ab79d07897baafca9468d7fecf313d88))

## [0.16.0](https://github.com/miha53cevic/lens/compare/v0.15.0...v0.16.0) (2026-12-02)


### Features

* Check yourself is retired: its setting, config field and questions are gone ([e944af0](https://github.com/miha53cevic/lens/commit/e944af07213326d188ff2ed6d42d5561595dd82e))
* Editor layout, the file as it is now with its changes in the gutter (experimental) ([5b04c2f](https://github.com/miha53cevic/lens/commit/5b04c2f36dbe6c0144788f37fcab09a0c8988f56))
* Settings → AI: the agent, out of Experimental, with its model and effort and your instructions ([29ac34b](https://github.com/miha53cevic/lens/commit/29ac34b6239bfe0b718ca166c730112a7b194a9e))
* the Instructions field in Settings can be resized ([f39fb4f](https://github.com/miha53cevic/lens/commit/f39fb4fa4201714684332507c7c557a373c0fab9))
* Types and definitions (TypeScript hover and go to definition) is a setting on the Code page, out of Experimental ([149bed7](https://github.com/miha53cevic/lens/commit/149bed7ab5dfc284ce9b7abc3c7b340106bb01d6))


### Bug Fixes

* the app reads the CLI's reasons when FORCE_COLOR is set ([d9390a5](https://github.com/miha53cevic/lens/commit/d9390a503e336754a69eb8657e10b1de8b5ce43f))

## [0.15.0](https://github.com/miha53cevic/lens/compare/v0.14.1...v0.15.0) (2026-11-30)


### Features

* read a flow's algorithm one side at a time, in blocks per entry point (experimental) ([da79d2c](https://github.com/miha53cevic/lens/commit/da79d2c626ffbc24ab93138b3b29cdebd7cf1178))
* write each flow as pseudocode, before and now, on its own page (experimental) ([b2d0613](https://github.com/miha53cevic/lens/commit/b2d061353fbb438bbf5aa9c1dbd56bc163566d1d))


### Bug Fixes

* don't say a new summary is waiting while the agent is still writing it ([ce92fc6](https://github.com/miha53cevic/lens/commit/ce92fc65db98a0fc06b6520b1c9ab6c55967788c))
* draw text with the system's default smoothing on macOS ([3728616](https://github.com/miha53cevic/lens/commit/37286169b3b59662bf91442e2484627156d5c21a))
* opening a change leaves a flow's page, so the review never lands back on it ([ed74300](https://github.com/miha53cevic/lens/commit/ed7430029f8f1705cd620700e88ff63b95f7d644))

## [0.14.1](https://github.com/miha53cevic/lens/compare/v0.14.0...v0.14.1) (2026-11-29)


### Bug Fixes

* give the session-ended page a title and a way back ([d7e5ef3](https://github.com/miha53cevic/lens/commit/d7e5ef3dc178166ca9e6e8283cb3a7b49e1fbae2))
* keep fold pills on one line, cut with an ellipsis ([0b4ccb9](https://github.com/miha53cevic/lens/commit/0b4ccb9c9cbd9943e29ccd178727d523f06a1409))
* keep the code card's header on one line in a narrow window ([11140f4](https://github.com/miha53cevic/lens/commit/11140f46906558717ba725b9bf3a56a0c09866b6))
* rebuild the search palette ([70271e4](https://github.com/miha53cevic/lens/commit/70271e4f60962b95bd22fff19536dbb7710e1b3a))
* reveal a jump's column sideways, and match file paths fuzzily ([0a8a9a2](https://github.com/miha53cevic/lens/commit/0a8a9a26eabaaf36dfd6a425eee497577dd27a99))
* say when a diff has nothing for an agent to summarize ([b0f0f6d](https://github.com/miha53cevic/lens/commit/b0f0f6da40218f27c25e79bd1e84e1c49f3604c0))
* side by side unwrapped scrolls like VS Code ([fb7f60f](https://github.com/miha53cevic/lens/commit/fb7f60f09c1909ac06efb63e17d799fedcbdb615))

## [0.14.0](https://github.com/miha53cevic/lens/compare/v0.13.0...v0.14.0) (2026-11-29)


### Features

* a wrap lines setting for both layouts (Settings → Code, key z) ([188a59d](https://github.com/miha53cevic/lens/commit/188a59d9802a9331547c9266efde29273a018f0a))
* ignore whitespace in the diff (Settings → Code, key i) ([ce6cb11](https://github.com/miha53cevic/lens/commit/ce6cb11f9bfe31c3c357e240f3326a89fab4044b))
* open the file in your editor (Settings → General, key E) ([92d49f0](https://github.com/miha53cevic/lens/commit/92d49f07ee1fd201e8f995fb9419916ebf9330dd))
* show mode, symlink and submodule changes ([5b42421](https://github.com/miha53cevic/lens/commit/5b4242194759dcbc20506229c184d07a76ba8cac))

## [0.13.0](https://github.com/miha53cevic/lens/compare/v0.12.0...v0.13.0) (2026-11-28)


### Features

* add the TextLink primitive and use it for links in text ([faea186](https://github.com/miha53cevic/lens/commit/faea186d7165566b06243bab8caf07d475371304))
* check the integrations again from the App page ([f0628ef](https://github.com/miha53cevic/lens/commit/f0628ef2d159a27bf9f9ef8ba32ecf3d9bfee2c1))
* list the integrations lens uses on the App page ([d1cfbe2](https://github.com/miha53cevic/lens/commit/d1cfbe2684817c2cb4f86c21014cb498fd3edfc8))
* make the checkout prompt a sentence with a link ([c965d53](https://github.com/miha53cevic/lens/commit/c965d53c610ecba7e05de114ddd9ce756b925482))
* pick a pull request CLI (gh) under Settings → Experimental ([17900b7](https://github.com/miha53cevic/lens/commit/17900b70729473ff90b2d8a653897a03b05b2dce))
* refresh the open pull requests from the PR panel ([9be657a](https://github.com/miha53cevic/lens/commit/9be657aa67f2a071c6128124bfe2daae5eab9609))
* remove the lens-build-review skill ([71890b5](https://github.com/miha53cevic/lens/commit/71890b57f9ec134560b0dea877faa4d579859f61))
* remove the Plan tab ([8235549](https://github.com/miha53cevic/lens/commit/8235549585611e86f5364f0e305f6dbdbe6ec68a))
* say when the PR CLI finds no open pull requests ([d981a7a](https://github.com/miha53cevic/lens/commit/d981a7ab265bad67f30e0aa58b95a4e53a48714a))

## [0.12.0](https://github.com/miha53cevic/lens/compare/v0.11.0...v0.12.0) (2026-11-27)


### Features

* show the app's update on every screen, with its release notes ([9f9849a](https://github.com/miha53cevic/lens/commit/9f9849acfa07a290c08c757bf2d8da769021065f))

## [0.11.0](https://github.com/miha53cevic/lens/compare/v0.10.0...v0.11.0) (2026-11-27)


### Features

* install the macOS app with one curl command ([3a43d5e](https://github.com/miha53cevic/lens/commit/3a43d5e6727021ae3e4e456e70a061a3e08c4af7))
* update the app from GitHub Releases ([0da62af](https://github.com/miha53cevic/lens/commit/0da62af97f104dc8b2fdf8c1ff3c194642b310c7))

## [0.10.0](https://github.com/miha53cevic/lens/compare/v0.9.1...v0.10.0) (2026-11-26)


### Features

* make the status bar's left side the same flat items as its notices, and fold notices that don't fit ([98d2d6f](https://github.com/miha53cevic/lens/commit/98d2d6f40c41841ee8d4dda6a26d0b8ee83ffc82))
* show the diff's lines added and removed under the progress ring on both tabs, and add Expand All ([c09b7f3](https://github.com/miha53cevic/lens/commit/c09b7f383dac9359445f3ec34621d99ba932898e))
* take the chrome's colors from the theme, as VS Code does, and color the icon from the default theme ([e529702](https://github.com/miha53cevic/lens/commit/e52970228dc9e4e95eaeb9d1f1b4ffb8393fef78))


### Bug Fixes

* keep a filter's count by its name, rework the checkout notice, and let tab buttons' edge be clicked through ([6c9ea5b](https://github.com/miha53cevic/lens/commit/6c9ea5bceda6a1ea6e588a6e511ed2cfd3cf7856))
* make the progress ring's track and the tree's guides readable on dark themes ([2afde8f](https://github.com/miha53cevic/lens/commit/2afde8f5effcb3da3d5064c45b23245c189af509))

## [0.9.1](https://github.com/miha53cevic/lens/compare/v0.9.0...v0.9.1) (2026-11-25)


### Bug Fixes

* make diff editor the same as vscodes ([#75](https://github.com/miha53cevic/lens/issues/75)) ([2698f26](https://github.com/miha53cevic/lens/commit/2698f26982909df176c3950a778ea4034ef115e6))

## [0.9.0](https://github.com/miha53cevic/lens/compare/v0.8.2...v0.9.0) (2026-11-17)


### Features

* agent support & fixes ([#72](https://github.com/miha53cevic/lens/issues/72)) ([aab34cb](https://github.com/miha53cevic/lens/commit/aab34cbe7e9affcaac96163a445cba4cddf51a42))

## [0.8.2](https://github.com/miha53cevic/lens/compare/v0.8.1...v0.8.2) (2026-11-17)


### Bug Fixes

* More fixes ([#70](https://github.com/miha53cevic/lens/issues/70)) ([11db55a](https://github.com/miha53cevic/lens/commit/11db55a8d1ab3f0f0940c7eea215fc7ac2af8383))

## [0.8.1](https://github.com/miha53cevic/lens/compare/v0.8.0...v0.8.1) (2026-11-16)


### Bug Fixes

* fixes round 3 ([#68](https://github.com/miha53cevic/lens/issues/68)) ([9d47929](https://github.com/miha53cevic/lens/commit/9d4792922b1340f3236e01c6180a37bc9d89aa2e))

## [0.8.0](https://github.com/miha53cevic/lens/compare/v0.7.0...v0.8.0) (2026-11-14)


### Features

* ts lsp ([#65](https://github.com/miha53cevic/lens/issues/65)) ([2a46f97](https://github.com/miha53cevic/lens/commit/2a46f97641deeaa6bf482053bdcf6434d113be91))


### Bug Fixes

* UI improvements ([#67](https://github.com/miha53cevic/lens/issues/67)) ([a2365d3](https://github.com/miha53cevic/lens/commit/a2365d3570208ae698e96b89d92c7de68ddd6007))

## [0.7.0](https://github.com/miha53cevic/lens/compare/v0.6.3...v0.7.0) (2026-11-13)


### Features

* Settings modal ([#64](https://github.com/miha53cevic/lens/issues/64)) ([ff875c2](https://github.com/miha53cevic/lens/commit/ff875c2c034962f5135537b6f0f25a52c5022566))
* side by side, the Plan tab and timings on by default ([#62](https://github.com/miha53cevic/lens/issues/62)) ([1d27b07](https://github.com/miha53cevic/lens/commit/1d27b07b4437ba5754e80600994bb43a9872306a))
* tab number keys ([#61](https://github.com/miha53cevic/lens/issues/61)) ([9521109](https://github.com/miha53cevic/lens/commit/952110917eb23903dd9244787b3edc2aad131c97))
* VS Code-style file tree, Close All and Collapse All ([#63](https://github.com/miha53cevic/lens/issues/63)) ([b5a2191](https://github.com/miha53cevic/lens/commit/b5a21915d846d728d4b38bdab1502be97269e53f))
* worktree support in the desktop app ([#59](https://github.com/miha53cevic/lens/issues/59)) ([4b7657d](https://github.com/miha53cevic/lens/commit/4b7657dfac8d6cfe2119d126d4cff5dd0b896cdd))

## [0.6.3](https://github.com/miha53cevic/lens/compare/v0.6.2...v0.6.3) (2026-11-09)


### Bug Fixes

* Tidying up ([#57](https://github.com/miha53cevic/lens/issues/57)) ([d1f67b9](https://github.com/miha53cevic/lens/commit/d1f67b90f8347c526f8a4c1c8ba5dd5c455aee84))

## [0.6.2](https://github.com/miha53cevic/lens/compare/v0.6.1...v0.6.2) (2026-11-07)


### Bug Fixes

* Performance improvements ([#56](https://github.com/miha53cevic/lens/issues/56)) ([8f7ffc0](https://github.com/miha53cevic/lens/commit/8f7ffc09b5cb8f3a0603dd29d570bf8dcd166637))
* Plan mode fixes ([#55](https://github.com/miha53cevic/lens/issues/55)) ([a6b9b65](https://github.com/miha53cevic/lens/commit/a6b9b65fc2f16d9aad57b6b2b16307475afd9447))
* Plan tab ([#53](https://github.com/miha53cevic/lens/issues/53)) ([8a40c25](https://github.com/miha53cevic/lens/commit/8a40c251bf4846cb2f30aec3d58cb263f6578ae2))

## [0.6.1](https://github.com/miha53cevic/lens/compare/v0.6.0...v0.6.1) (2026-11-06)


### Bug Fixes

* Bug refactor sweep ([#50](https://github.com/miha53cevic/lens/issues/50)) ([77a2653](https://github.com/miha53cevic/lens/commit/77a2653e7c0cf812217796c258563ed114ae6483))
* Feedback fixes ([#52](https://github.com/miha53cevic/lens/issues/52)) ([0344b2d](https://github.com/miha53cevic/lens/commit/0344b2dff627ba1eeab6ee0b4beac0e4ccea8ef8))

## [0.6.0](https://github.com/miha53cevic/lens/compare/v0.5.0...v0.6.0) (2026-11-02)


### Features

* a dismissed chip lists the changes whose concerns the reader dismissed ([1676d40](https://github.com/miha53cevic/lens/commit/1676d40ade8e8fcda2c12da30ac72f5b32bc1997))
* add a UI size stepper (80-150%) to the viewer and the app ([#40](https://github.com/miha53cevic/lens/issues/40)) ([47f2031](https://github.com/miha53cevic/lens/commit/47f2031c3e627da496548dee0f64e572b0aa7490))
* Add tests for resource accessors, Git diff parsing, and PR handling ([8ce9c38](https://github.com/miha53cevic/lens/commit/8ce9c386327a91f9e940e162e53b08e931fe4cb6))
* an easier-to-read settings dialog ([35bfcc0](https://github.com/miha53cevic/lens/commit/35bfcc0bf362f356f41cbdc5fca80831c12c273e))
* Ask rail in the viewer ([8365185](https://github.com/miha53cevic/lens/commit/836518560845fa9a0df7ebf98007cf9131caeeca))
* ask session and endpoints for the Ask rail ([2fb3bb2](https://github.com/miha53cevic/lens/commit/2fb3bb21430e8333a58a7ad97bab393d7b751af3))
* center the Summary overview in a reading column ([cd412db](https://github.com/miha53cevic/lens/commit/cd412db9fc7218c6b6975f8799016c6a29de0c1f))
* commands to run in the agent copy on click ([987a000](https://github.com/miha53cevic/lens/commit/987a000e7587009b3c0700f46b88245de00adbb8))
* inbox layout for the Summary list ([#43](https://github.com/miha53cevic/lens/issues/43)) ([3a7a60b](https://github.com/miha53cevic/lens/commit/3a7a60ba2f00afa24d9b9078b5430f54b602719a))
* lens --version, About on Windows/Linux, and an error boundary around each page ([#21](https://github.com/miha53cevic/lens/issues/21)) ([60558d6](https://github.com/miha53cevic/lens/commit/60558d60bf16570393fc93c6414a766149361b69))
* lens ask listen/reply ([fbe3402](https://github.com/miha53cevic/lens/commit/fbe34024d4baa568634d68f8115dd14e7677205d))
* mark files as read ([45a6a11](https://github.com/miha53cevic/lens/commit/45a6a11811ff8eb48927d811c21244dbe892f3f8))
* Next round ([#47](https://github.com/miha53cevic/lens/issues/47)) ([2a8e9f0](https://github.com/miha53cevic/lens/commit/2a8e9f0e4623df60f2e2bb5cb61909bac7bef613))
* one code card for both views, accent-colored selection, plain flow names ([0397e47](https://github.com/miha53cevic/lens/commit/0397e47057cd6f6b5df28c9a4e88dee93e618bde))
* overview part of summary tab ([886d7a9](https://github.com/miha53cevic/lens/commit/886d7a9bcde3b520582a3747e0c71a74c4714708))
* reader notes on lines, and a right-click menu on the code ([#32](https://github.com/miha53cevic/lens/issues/32)) ([5b7a6c7](https://github.com/miha53cevic/lens/commit/5b7a6c7cd701c6bd3b5efea3bf6c04bb10d22acc))
* side by side diff view ([#31](https://github.com/miha53cevic/lens/issues/31)) ([f077749](https://github.com/miha53cevic/lens/commit/f0777492f0b69c9a78d9ac07be4cdf7932f08a88))
* step through notes with N, find files by path, show deleted files ([#42](https://github.com/miha53cevic/lens/issues/42)) ([06741fc](https://github.com/miha53cevic/lens/commit/06741fc503da6c8479ec2e34795223a50b0bb795))
* summary overview map view ([9e203ee](https://github.com/miha53cevic/lens/commit/9e203eecd549afeee7201da5d79afd6e7d6b0f0b))
* summary tab ([b57d45d](https://github.com/miha53cevic/lens/commit/b57d45d65a0a5ae8a73ec2c8c471452dcfd91acd))
* summary tab file filter ([238daaa](https://github.com/miha53cevic/lens/commit/238daaaad7748c105fc254b2da88c30f49d174b4))
* summary v2 — ranked flows, concerns, readable changes ([620b075](https://github.com/miha53cevic/lens/commit/620b075e01ee7690efc1d4eed2d40163e6cf4b03))
* the ? help shows its shortcuts in Global, Code and Summary tabs ([c205e65](https://github.com/miha53cevic/lens/commit/c205e65f0d3c381c0d9f9a58f695106f21f1f17e))
* the Ask rail's listening dot pulses ([a102b75](https://github.com/miha53cevic/lens/commit/a102b75a5f25bed3094e4b6bcdec29a4f8c2d532))
* the viewer's design system and the Review doc look ([3b41417](https://github.com/miha53cevic/lens/commit/3b4141744605ef405c09e874a10d8fd3a09ac22a))
* the viewer's icons come from lucide-react; a flow's chevron centers on its wrapped title ([c06d30f](https://github.com/miha53cevic/lens/commit/c06d30f9992eb1bb421a98123b0c589fd4d7c27c))


### Bug Fixes

* a verdict on a concern doesn't move the summary list ([1b42e16](https://github.com/miha53cevic/lens/commit/1b42e16342533dcf80882a96fbc88bdd6ebfd915))
* alt-click finds usages in the Summary view; inbox opens unfolded ([#44](https://github.com/miha53cevic/lens/issues/44)) ([df0c278](https://github.com/miha53cevic/lens/commit/df0c278a10a58e23314097bc55d1ab5d6d859856))
* an Ask selection ending on a fold pill takes in the folded region instead of keeping the old selection ([32356ce](https://github.com/miha53cevic/lens/commit/32356ced16f32ffa55ae6b405751f682137c16c3))
* appwide fixes ([#22](https://github.com/miha53cevic/lens/issues/22)) ([2f68d47](https://github.com/miha53cevic/lens/commit/2f68d47226f48ed2a51222ad06199f19d00a064b))
* Architecture improvements ([#35](https://github.com/miha53cevic/lens/issues/35)) ([603b18f](https://github.com/miha53cevic/lens/commit/603b18f8750d49a79f55f802278c8c445baaf79d))
* Ask points the agent at the PR's blob, GitHub ssh remotes with ports, no guessing between remotes ([c0b4bfe](https://github.com/miha53cevic/lens/commit/c0b4bfee80e308af93bbd4ade3259223aeb7d34e))
* Ask rail gaps ([e34e4a9](https://github.com/miha53cevic/lens/commit/e34e4a9a3d70a08b0006ab338d59e369622fea1a))
* bug fixes ([75e0f7e](https://github.com/miha53cevic/lens/commit/75e0f7e42242251b4f6a6c3f4eaefbb7c1e3da9b))
* classify counts callbacks run now as work, refuses defaulted forwarding, folds rest pass-through again ([f93f8e8](https://github.com/miha53cevic/lens/commit/f93f8e853774453b91e19e83e898ece1a849ba7b))
* classify keep markers, getters/setters, data pill names; glob **/ and callPatterns validation ([8d655b3](https://github.com/miha53cevic/lens/commit/8d655b37efcfcf761e10271ddbcf263b6e15e46d))
* classify keeps guards with working conditions, non-verbatim delegation and computed keys visible ([120aa02](https://github.com/miha53cevic/lens/commit/120aa02f07b62c45a715c2785b39324462a1ab16))
* classify never folds work hidden in log arguments, guard exits or trailing comments ([8d9a9c3](https://github.com/miha53cevic/lens/commit/8d9a9c3b344130f02715d66e152d717448e3c327))
* color removed lines as the old file colors them ([#38](https://github.com/miha53cevic/lens/issues/38)) ([7c795f2](https://github.com/miha53cevic/lens/commit/7c795f22c2784ce45458f0a92975c124f6139fc0))
* drop the ⋯ button's settings-changed dot ([6e9d708](https://github.com/miha53cevic/lens/commit/6e9d708914c32c6b13ec6c4ebf37e97e48811f52))
* feedback fixes ([#27](https://github.com/miha53cevic/lens/issues/27)) ([0f8c3d4](https://github.com/miha53cevic/lens/commit/0f8c3d490b4988520a1f3ec83baae0302a3428f6))
* fixes ([#33](https://github.com/miha53cevic/lens/issues/33)) ([89a4526](https://github.com/miha53cevic/lens/commit/89a4526cd8cd0ec470bac9f028caa1d2e081f8e8))
* gap and simplifications ([5a55826](https://github.com/miha53cevic/lens/commit/5a5582695cb4f3fd005d559fe255aad80a6b89d7))
* git diff parsing, directory walk and CLI edge cases ([5fc1899](https://github.com/miha53cevic/lens/commit/5fc189911ee06eab07bca0cbbb770f8b02bab862))
* hasEffects stops at function boundaries, commented imports stay grouped, Ask selection clamps off-row ends ([b82036d](https://github.com/miha53cevic/lens/commit/b82036d9b363aac811042fce566431ae1f0b2746))
* highlight removed lines and group unfiled changes by file ([#37](https://github.com/miha53cevic/lens/issues/37)) ([2a2783a](https://github.com/miha53cevic/lens/commit/2a2783a7a4b938558a038895919cb73cf570af98))
* incorrect last version tag ([6c8a0de](https://github.com/miha53cevic/lens/commit/6c8a0de7715a82438f2b74231616645f38137b27))
* install-skill works on Windows ([6a144d7](https://github.com/miha53cevic/lens/commit/6a144d72817e1f2af28871d7d50332011629bab6))
* more fixes ([5a9f202](https://github.com/miha53cevic/lens/commit/5a9f202c4169432bb4ba6f01ff1421fc4e74e6a9))
* more fixes ([#29](https://github.com/miha53cevic/lens/issues/29)) ([03e06f8](https://github.com/miha53cevic/lens/commit/03e06f86fc78493bd6a98b37ef7da8dd34547cc7))
* Motion exit ([#41](https://github.com/miha53cevic/lens/issues/41)) ([5741c7c](https://github.com/miha53cevic/lens/commit/5741c7c29ee6fb1d8ba6a46ed86770ea48bf5830))
* server.json goes in a .lens/ that ignores itself ([719995c](https://github.com/miha53cevic/lens/commit/719995c4ad3d2bc1c3447de8223bc69590511793))
* setters fold only when storing their own parameter; no-cors cross-site GETs are refused; a drag ending off the rows keeps the Ask selection ([34b387c](https://github.com/miha53cevic/lens/commit/34b387ca08e82a5829b737e8ee791fd11785f771))
* simplify cli args ([303160a](https://github.com/miha53cevic/lens/commit/303160ae15685feee21a5a49e121eee0950edbb8))
* summary fixes ([#24](https://github.com/miha53cevic/lens/issues/24)) ([0603c18](https://github.com/miha53cevic/lens/commit/0603c18f395db2d5d592e4f390eb977af8cdd149))
* summary submit edge cases and blank-line units ([a134fe1](https://github.com/miha53cevic/lens/commit/a134fe1c633dac94bd1167419f6b3a84280e76f9))
* summary units keep method decorators with the method; a deletion's blank line doesn't touch the next declaration ([e924dfc](https://github.com/miha53cevic/lens/commit/e924dfcc0e74a4939ff77b162ceaa5ef139b19f9))
* the summary list shows a flow's whole title, wrapped, with its path under it ([14e193b](https://github.com/miha53cevic/lens/commit/14e193b2032f5b177db25625d9f742b92aa0c470))
* the Summary tab doesn't say "No summary yet" when a newer summary is on the server ([1e3456d](https://github.com/miha53cevic/lens/commit/1e3456d8f4c2c8db176978e4eb621746f3a1e273))
* tiny stuff ([#26](https://github.com/miha53cevic/lens/issues/26)) ([c2595b8](https://github.com/miha53cevic/lens/commit/c2595b8c2c8fb60d16ef374096122fd5b6834369))
* update readme ([89c285d](https://github.com/miha53cevic/lens/commit/89c285d763e5dcef118c3afaf73bca458bdb5efa))
* viewer hunks, scroll, stale summary, shortcuts and test-file jumps ([f96d9b6](https://github.com/miha53cevic/lens/commit/f96d9b61e85f7d8b0a3fa3f6cf7e0d7b947211c9))
* viewer server rejects foreign hosts/origins; Ask route and cite edge cases ([88d01b4](https://github.com/miha53cevic/lens/commit/88d01b4566e93375edfb8de1a4992f24f7a04163))
* viewer word search with $ names, Ask copy while a question waits, per-line concern marks ([2056e2e](https://github.com/miha53cevic/lens/commit/2056e2e64aecd39c18108c65012977412f20a1f2))
* Windows paths and browser launch ([328f123](https://github.com/miha53cevic/lens/commit/328f123a59de7ee8b04a98a3b4cda0ae8b2d3579))

## [0.5.0](https://github.com/miha53cevic/lens/compare/v0.4.1...v0.5.0) (2026-11-02)


### Features

* Next round ([#47](https://github.com/miha53cevic/lens/issues/47)) ([2a8e9f0](https://github.com/miha53cevic/lens/commit/2a8e9f0e4623df60f2e2bb5cb61909bac7bef613))

## [0.4.1](https://github.com/miha53cevic/lens/compare/v0.4.0...v0.4.1) (2026-11-01)


### Bug Fixes

* update readme ([89c285d](https://github.com/miha53cevic/lens/commit/89c285d763e5dcef118c3afaf73bca458bdb5efa))

## [0.4.0](https://github.com/miha53cevic/lens/compare/v0.3.1...v0.4.0) (2026-10-31)


### Features

* add a UI size stepper (80-150%) to the viewer and the app ([#40](https://github.com/miha53cevic/lens/issues/40)) ([47f2031](https://github.com/miha53cevic/lens/commit/47f2031c3e627da496548dee0f64e572b0aa7490))
* inbox layout for the Summary list ([#43](https://github.com/miha53cevic/lens/issues/43)) ([3a7a60b](https://github.com/miha53cevic/lens/commit/3a7a60ba2f00afa24d9b9078b5430f54b602719a))
* step through notes with N, find files by path, show deleted files ([#42](https://github.com/miha53cevic/lens/issues/42)) ([06741fc](https://github.com/miha53cevic/lens/commit/06741fc503da6c8479ec2e34795223a50b0bb795))


### Bug Fixes

* alt-click finds usages in the Summary view; inbox opens unfolded ([#44](https://github.com/miha53cevic/lens/issues/44)) ([df0c278](https://github.com/miha53cevic/lens/commit/df0c278a10a58e23314097bc55d1ab5d6d859856))
* Architecture improvements ([#35](https://github.com/miha53cevic/lens/issues/35)) ([603b18f](https://github.com/miha53cevic/lens/commit/603b18f8750d49a79f55f802278c8c445baaf79d))
* color removed lines as the old file colors them ([#38](https://github.com/miha53cevic/lens/issues/38)) ([7c795f2](https://github.com/miha53cevic/lens/commit/7c795f22c2784ce45458f0a92975c124f6139fc0))
* highlight removed lines and group unfiled changes by file ([#37](https://github.com/miha53cevic/lens/issues/37)) ([2a2783a](https://github.com/miha53cevic/lens/commit/2a2783a7a4b938558a038895919cb73cf570af98))
* Motion exit ([#41](https://github.com/miha53cevic/lens/issues/41)) ([5741c7c](https://github.com/miha53cevic/lens/commit/5741c7c29ee6fb1d8ba6a46ed86770ea48bf5830))

## [0.3.1](https://github.com/miha53cevic/lens/compare/v0.3.0...v0.3.1) (2026-10-23)


### Bug Fixes

* fixes ([#33](https://github.com/miha53cevic/lens/issues/33)) ([89a4526](https://github.com/miha53cevic/lens/commit/89a4526cd8cd0ec470bac9f028caa1d2e081f8e8))

## [0.3.0](https://github.com/miha53cevic/lens/compare/v0.2.3...v0.3.0) (2026-10-22)


### Features

* reader notes on lines, and a right-click menu on the code ([#32](https://github.com/miha53cevic/lens/issues/32)) ([5b7a6c7](https://github.com/miha53cevic/lens/commit/5b7a6c7cd701c6bd3b5efea3bf6c04bb10d22acc))
* side by side diff view ([#31](https://github.com/miha53cevic/lens/issues/31)) ([f077749](https://github.com/miha53cevic/lens/commit/f0777492f0b69c9a78d9ac07be4cdf7932f08a88))


### Bug Fixes

* more fixes ([#29](https://github.com/miha53cevic/lens/issues/29)) ([03e06f8](https://github.com/miha53cevic/lens/commit/03e06f86fc78493bd6a98b37ef7da8dd34547cc7))

## [0.2.3](https://github.com/miha53cevic/lens/compare/v0.2.2...v0.2.3) (2026-10-21)


### Bug Fixes

* feedback fixes ([#27](https://github.com/miha53cevic/lens/issues/27)) ([0f8c3d4](https://github.com/miha53cevic/lens/commit/0f8c3d490b4988520a1f3ec83baae0302a3428f6))

## [0.2.2](https://github.com/miha53cevic/lens/compare/v0.2.1...v0.2.2) (2026-10-19)


### Bug Fixes

* summary fixes ([#24](https://github.com/miha53cevic/lens/issues/24)) ([0603c18](https://github.com/miha53cevic/lens/commit/0603c18f395db2d5d592e4f390eb977af8cdd149))
* tiny stuff ([#26](https://github.com/miha53cevic/lens/issues/26)) ([c2595b8](https://github.com/miha53cevic/lens/commit/c2595b8c2c8fb60d16ef374096122fd5b6834369))

## [0.2.1](https://github.com/miha53cevic/lens/compare/v0.2.0...v0.2.1) (2026-10-17)


### Bug Fixes

* appwide fixes ([#22](https://github.com/miha53cevic/lens/issues/22)) ([2f68d47](https://github.com/miha53cevic/lens/commit/2f68d47226f48ed2a51222ad06199f19d00a064b))

## [0.2.0](https://github.com/miha53cevic/lens/compare/v0.1.4...v0.2.0) (2026-10-17)


### Features

* lens --version, About on Windows/Linux, and an error boundary around each page ([#21](https://github.com/miha53cevic/lens/issues/21)) ([60558d6](https://github.com/miha53cevic/lens/commit/60558d60bf16570393fc93c6414a766149361b69))


### Bug Fixes

* incorrect last version tag ([6c8a0de](https://github.com/miha53cevic/lens/commit/6c8a0de7715a82438f2b74231616645f38137b27))
