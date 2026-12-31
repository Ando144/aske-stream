import { cloudflareSetupEn } from './cloudflareSetup';
import { pairingEn } from './pairing';
import { movedEn } from './moved';
import { backupEn } from './backup';
import { repairEn } from './repair';
import { oldWorkerEn } from './oldWorker';
import { updateAndroidEn } from './updateAndroid';
import { widgetEn } from './widget';
import { deviceLinkEn } from './deviceLink';
import { lyricsEn } from './lyrics';
import { autoEn } from './auto';
import { ytEngineEn } from './ytEngine';
import { otherDeviceEn } from './otherDevice';
import { shareEn } from './share';
import { parcelEn } from './parcel';
import { pickEn } from './pick';
import { jamEn } from './jam';
import { statsEn } from './stats';
import { studyEn } from './study';
import { groupsEn } from './groups';
import { podcastsEn } from './podcasts';
import { playbackEn } from './playback';
import { libraryScopeEn } from './libraryScope';
import { dlEn } from './dl';
import { downloadsEn } from './downloads';
import { jamRemoteEn } from './jamRemote';
import { groupListEn } from './groupList';
import { groupLookEn } from './groupLook';
import { youtubeMoreEn } from './youtubeMore';
import { spotifyGuideEn } from './spotifyGuide';
import { spotifyStartEn } from './spotifyStart';
import { spotifyRunEn } from './spotifyRun';
import { spotifySendEn } from './spotifySend';
import { importHubEn } from './importHub';
import { exportOutEn } from './exportOut';
import { spotifyAccessEn } from './spotifyAccess';
import { spotifyViewEn } from './spotifyView';
import { sessionsEn } from './sessions';
import { recommendEn } from './recommend';
import { settingsMenuEn } from './settingsMenu';
import { radioLiveEn } from './radioLive';
import { posterEn } from './poster';
import { noticesEn } from './notices';
import { insightsEn } from './insights';
import { radioEditEn } from './radioEdit';
import { radioHomeEn } from './radioHome';
import { storiesEn } from './stories';
/** English is the source of truth: the other languages must define every key. */
export const en = {
  'app.name': 'Aske Stream',

  'nav.library': 'Library',
  'nav.playlists': 'Playlists',
  'nav.radio': 'Radio',
  'nav.offline': 'Offline',
  'nav.settings': 'Settings',

  'common.cancel': 'Cancel',
  'common.save': 'Save',
  'common.create': 'Create',
  'common.delete': 'Delete',
  'common.close': 'Close',
  'common.retry': 'Retry',
  'common.loading': 'Loading…',
  'part.loadFailed':
    'This part of the app could not be opened. Check your connection and reload it; your music is safe.',
  'part.reload': 'Reload',
  'common.play': 'Play',
  'common.pause': 'Pause',
  'common.more': 'More options',
  'common.back': 'Back',
  'common.song': '1 song',
  'common.songs': '{count} songs',
  'common.offlineBanner': 'No good connection: showing your downloaded music',
  'common.offlineBannerHint': 'We will try again by ourselves; you do not need to do anything.',
  'boot.loading': 'Opening Aske Stream…',

  'pair.title': 'Connect to your Cloudflare',
  'pair.subtitle':
    'Type the address and the key of your Aske Stream. You only do this once on each phone or computer; after that the app signs in by itself.',
  'pair.keyLabel': 'Key',
  'pair.submit': 'Connect',
  'pair.invalid': 'That key is not valid.',
  'pair.notConfigured':
    'Your server is half set up: it has no key yet. Whoever installed it needs to finish that step of the guide.',
  'pair.help':
    'Whoever set up your Cloudflare has the address and the key. If it was you, they are in the .env file of the project folder, on the ASKE_URL and ASKE_ACCESS_KEY lines.',

  'library.title': 'Your library',
  'library.search': 'Search songs, artists, albums',
  'library.filterAll': 'All',
  'library.filterLiked': 'Liked',
  'library.filterDownloaded': 'Downloaded',
  'library.sortRecent': 'Recently added',
  'library.sortTitle': 'Title',
  'library.sortArtist': 'Artist',
  'library.sort': 'Sort',
  'library.sortLabel': 'Sort: {criterion}',
  'library.sortShortRecent': 'Recent',
  'library.sortShortTitle': 'Title',
  'library.sortShortArtist': 'Artist',
  'library.empty': 'Your library is empty',
  'library.emptyHint':
    'To add music, go to “Download”: in the Android app you search and download songs, and from the computer you send them to the phone.',
  'library.noResults': 'No songs match your search',
  'library.unknownArtist': 'Unknown artist',

  'liked.title': 'Liked songs',
  'liked.empty': 'Songs you like will appear here. Tap the heart on any song.',

  'playlists.title': 'Playlists',
  'playlists.new': 'New playlist',
  'playlists.namePlaceholder': 'Playlist name',
  'playlists.empty': 'No playlists yet. Create one to start organising your music.',
  'playlists.emptyPlaylist': 'This playlist is empty. Add songs from the ⋮ menu of any song.',
  'playlists.rename': 'Rename',
  'playlists.delete': 'Delete playlist',
  'playlists.deleteConfirm': 'Delete “{name}”? The songs stay in your library.',
  'playlists.download': 'Download',
  'playlists.downloaded': 'Downloaded',
  'playlists.notFound': 'This playlist does not exist anymore.',

  'track.playNext': 'Play next',
  'track.addToQueue': 'Add to queue',
  'track.like': 'Add to Liked songs',
  'track.unlike': 'Remove from Liked songs',
  'track.addToPlaylist': 'Add to playlist…',
  'track.removeFromPlaylist': 'Remove from this playlist',
  'track.download': 'Download (keep offline)',
  'track.removeDownload': 'Remove download',
  'track.delete': 'Delete from library',
  'track.deleteConfirm':
    'Delete “{title}” from your library? It is deleted for good, including the song file.',
  'track.notAvailable': 'Not downloaded',

  'sheet.addToPlaylist': 'Add to playlist',
  'sheet.inPlaylist': 'Added',

  'player.nowPlaying': 'Now playing',
  'player.upNext': 'Up next',
  'player.queueEmpty': 'Nothing else in the queue',
  'player.shuffle': 'Shuffle',
  'player.shuffleOn': 'Shuffle on: songs play in a mixed order',
  'player.shuffleOff': 'Shuffle off: songs play in list order',
  'player.repeatOffHint': 'No repeat: music stops at the end of the list',
  'player.repeatAllHint': 'Repeat list: starts again when it ends',
  'player.repeatOneHint': 'Repeat song: this one plays again and again',
  'player.repeatOff': 'Repeat off',
  'player.repeatAll': 'Repeat all',
  'player.repeatOne': 'Repeat one',
  'player.previous': 'Previous',
  'player.next': 'Next',
  'player.volume': 'Volume',
  'player.live': 'Live',
  'player.radio': 'Radio',
  'player.minimize': 'Minimise player',
  'player.open': 'Open player',

  'radio.title': 'Radio',
  'radio.myStations': 'Your stations',
  'radio.catalog': 'Explore stations',
  'radio.search': 'Search stations',
  'radio.allCountries': 'All countries',
  'radio.allGenres': 'All',
  'radio.orderVotes': 'Most voted',
  'radio.orderTrend': 'Trending',
  'radio.orderClicks': 'Most played',
  'radio.orderName': 'A–Z',
  'radio.loadMore': 'Load more',
  'radio.noResults': 'No stations found',
  'radio.catalogError': 'The station catalog is not reachable right now.',
  'radio.addCustom': 'Add a station by its link',
  'radio.customName': 'Name',
  'radio.customUrl': 'Station link',
  'radio.customUrlHint':
    'You find it on the station’s website (sometimes called “listen in another player”). It starts with https:// or http://. Those starting with http:// only play in the Android app.',
  'radio.like': 'Like station',
  'radio.unlike': 'Unlike station',
  'radio.remove': 'Remove station',
  'radio.removeConfirm': 'Remove “{name}” from your stations?',
  'radio.streamError': 'This station cannot be played right now.',
  'radio.offline': 'Radio needs an internet connection.',

  'offline.title': 'Offline',
  'offline.subtitle':
    'A rotating selection of your library stays on this phone. Songs you have heard are swapped for new ones after a while.',
  'offline.quota': 'Offline music',
  'offline.rotateAfter': 'Swap songs you have heard after',
  'offline.autoFill': 'Fill automatically',
  'offline.autoFillHint': 'Pick random songs from your library until the limit is reached.',
  'offline.allowCellular': 'Download on mobile data',
  'offline.allowCellularHint': 'When off, automatic downloads wait for Wi-Fi (Android only).',
  'offline.usage': '{used} of {quota} used',
  'offline.pinnedCount': 'Downloaded by you: {count}',
  'offline.autoCount': 'Automatic: {count}',
  'offline.pinned': 'Picked by you',
  'offline.auto': 'Automatic',
  'offline.modeMix': 'From a mix',
  'offline.heard': 'Heard',
  'offline.rotatesIn': 'swapped {time}',
  'offline.rotatesSoon': 'swapped at the next update',
  'offline.refresh': 'Update now',
  'offline.running': 'Updating…',
  'offline.lastRun': 'Last update: {time}',
  'offline.never': 'never',
  'offline.clearAuto': 'Remove automatic downloads',
  'offline.clearAutoConfirm': 'Remove all automatic downloads from this device? Pinned songs stay.',
  'offline.empty': 'Nothing downloaded yet.',
  'offline.storage': 'Device storage used: {size}',
  'offline.pinnedOverQuota':
    'Your manual downloads exceed the limit, so nothing is added automatically.',
  'offline.hours': '{n} h',
  'offline.days': '{n} days',
  'offline.minutes': '{n} min',

  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.device': 'This device',
  'settings.unpair': 'Disconnect from Cloudflare',
  'settings.unpairConfirm':
    'Disconnect this device from your Cloudflare? Your music stays stored there and downloads are kept, but you will need the access key to connect again.',
  'settings.app': 'App',
  'android.title': 'Android app',
  'android.text':
    'On an Android phone you can install the app: it keeps playing with the screen off, shows controls on the lock screen and updates right from here.',
  'android.download': 'Download the app (APK file)',
  'update.version': 'Installed version: {version}',
  'update.check': 'Check for updates',
  'update.checking': 'Checking for updates…',
  'update.upToDate': 'You have the latest version.',
  'update.howItWorks': 'The app checks for a new version once a day and lets you know.',
  'update.available': 'A new version is available: {version}',
  'update.whatsNew': "See what's new",
  'update.explain':
    'A {size} file is downloaded. Then Android asks whether you want to install the update: tap “Update”. Your music, playlists and settings are kept.',
  'update.install': 'Update now',
  'update.downloading': 'Downloading the update… {percent}',
  'update.permissionText':
    'One permission is missing. Android only installs updates that do not come from the Play Store if you allow it, and it asks only once. Tap “Give permission”, turn on “Allow from this source” and come back with the Back button: the update continues by itself.',
  'update.permissionButton': 'Give permission',
  'update.retry': 'Try again',
  'update.error': 'Could not check or download: {error}',
  'update.noReleases': 'no version has been published yet',
  'nav.download': 'Download',
  'settings.offline': 'Offline music',
  'settings.offlineHint': 'How much music is kept on this phone to listen without internet',
  'send.title': 'Send to phone',
  'send.introTitle': 'Pick music here and your phone downloads it',
  'send.introText':
    'Search for a song or playlist, or paste a YouTube link, and tap “Send to phone”. Next time you open the app on your phone, it downloads it and uploads it to your library: then you can listen here and there. (Computers cannot download from YouTube in the web app; the phone can.)',
  'send.needsApp':
    'To download music from YouTube you need the Android app. If you also connect your Cloudflare, you can pick songs here and send them to your phone to download.',
  'send.send': 'Send to phone',
  'send.sendPlaylist': 'Send the playlist to the phone',
  'send.playlistHint':
    'The phone will download every song in the playlist and create a playlist with the same name.',
  'send.sent': 'Sent. It will download next time you open the app on your phone.',
  'send.sentShort': 'Sent',
  'send.failed': 'Could not send. Check your connection.',
  'send.listTitle': 'Sent to phone',
  'send.empty': 'You have not sent anything yet.',
  'send.pill.pending': 'Waiting for phone',
  'send.pill.taken': 'Downloading',
  'send.pill.done': 'Done',
  'send.pill.error': 'Error',
  'send.st.pending': 'Will download when you open the app on your phone',
  'send.st.taken': 'The phone is downloading it',
  'send.st.done': 'It is in your library',
  'send.st.error': 'Could not be downloaded',
  'send.detailDone': 'Songs in your library: {count}',
  'send.detailPartial': '{ok} downloaded, {failed} failed',
  'send.detailAlready': 'You already had everything',
  'send.pickedUp': 'Downloading {count} items sent from the computer',
  'send.pickedUp.one': 'Downloading 1 item sent from the computer',
  'storage.title': 'Storage',
  'storage.cloud': 'Your Cloudflare',
  'storage.ofLimit': '{used} of {limit}',
  'storage.cloudLeft': 'About {count} more songs fit without paying anything',
  'storage.cloudFull':
    'Full: no more songs are uploaded so it stays free. Delete some to make room.',
  'storage.cloudAlmostFull':
    'Almost full. When it reaches the limit, the app stops uploading so you never have to pay.',
  'storage.cloudHint':
    'Cloudflare gives 10 GB for free. The app never uploads more than that, so you will not be charged.',
  'storage.cloudUnavailable': 'Cannot check right now (offline?).',
  'storage.onDevice': 'Songs on this phone',
  'storage.offlineCopies': 'Copies for listening offline',
  'storage.songsSize': '{count} songs · {size}',
  'storage.songsSize.one': '1 song · {size}',
  'storage.phoneFree': 'Free space on the phone',
  'storage.browserFree': 'Space the browser allows the app',
  'storage.fitsSongs': 'About {count} songs fit',
  'storage.freeOf': '{free} free of {total}',
  'help.title': 'Help',
  'help.subtitle': 'Short answers to the most common questions. Search or pick a topic.',
  'help.search': 'Search the help (for example: playlist, radio, space)',
  'help.noResults': 'No articles with those words. Try simpler ones.',
  'help.related': 'More on this topic',
  'help.learnMore': 'Learn more',
  'settings.helpCenter': 'Help centre',
  'settings.helpCenterHint': 'Frequent questions and step-by-step guides',
  'settings.replayIntro': 'Show the introduction again',
  'settings.resetTips': 'Show the tips again',
  'settings.tipsReset': 'Tips will appear again on each screen',
  'tips.gotIt': 'Got it',
  'tips.library':
    'Tap a song to play it. Press and hold one to pick several at once, and swipe it to the right to add it to the queue.',
  'tips.playlists':
    'Create playlists to organise your music and group them into folders. Tap “…” for more options. With the ⠿ handle you move a playlist into a folder or change the order of the folders. “Liked songs” fills itself when you tap the heart.',
  'tips.podcasts':
    'Talks and interviews go here, apart from your music. The app remembers where you were in each episode.',
  'tips.radio':
    'Find stations by name, country or genre. Tap the heart to keep them at the top, in “Your favourites”.',
  'tips.offline':
    'Here you choose how much music the phone keeps for when you have no internet. The app refreshes it by itself.',
  'firstSteps.title': 'First steps',
  'firstSteps.progress': '{done} of {total}',
  'firstSteps.hide': 'Hide first steps',
  'firstSteps.song': 'Get your first song',
  'firstSteps.playlist': 'Create a playlist',
  'firstSteps.radio': 'Save your favourite radio station',
  'firstSteps.help': 'Have a look at the help',
  'welcome.1.title': 'Your music, truly yours',
  'welcome.1.text':
    'Aske Stream is like Spotify, but the music is yours: you get it once and listen whenever you like, with no ads and no subscriptions.',
  'welcome.2.title': 'Get music in seconds',
  'welcome.2.text':
    'Search YouTube for songs or playlists and download them with one tap in the Android app. You can also import your files or send songs from the computer.',
  'welcome.3.title': 'Listen anywhere',
  'welcome.3.text':
    'Without internet, with the screen off and from the lock screen. With playlists, podcasts and thousands of radio stations from all over the world.',
  'welcome.4.title': 'You decide where it is kept',
  'welcome.4.text':
    'Now you choose where to keep your music: on this phone (the simplest), in your Google Drive (so you never lose it and also have it on your computer) or on your own Cloudflare. You can change it whenever you like, and nobody else can see it.',
  'welcome.next': 'Next',
  'welcome.skip': 'Skip',
  'welcome.start': 'Get started',
  'welcome.step': 'Step {n} of {total}',
  'setup.helpChoose': 'Not sure which to choose?',
  'pair.problemsLink': 'Not connecting? See the fixes',
  'pair.subtitleKeyOnly':
    'Type the key of your Aske Stream. You only do this once on each phone or computer; after that the app signs in by itself.',
  'pair.helpKeyOnly':
    'Whoever set up your Cloudflare has the key. If it was you, it is in the .env file of the project folder, on the ASKE_ACCESS_KEY line.',
  'settings.madeBy': 'Made by',
  'settings.authorGithub': 'The author’s other projects on GitHub',
  'settings.about': 'About',
  'settings.aboutText':
    'Aske Stream is an open-source music app: the music is yours and you decide where it lives: on the device, in your Google Drive or on your own free Cloudflare server.',
  'settings.source': 'Source code on GitHub',
  'settings.persistent': 'Protect downloaded songs',
  'settings.persistentOn': 'On: the browser will not delete them',
  'settings.persistentOff': 'Off: if the computer runs out of space, the browser might delete them',

  'toast.offline': 'You are offline',
  'folders.new': 'New folder',
  'folders.namePlaceholder': 'Folder name',
  'folders.rename': 'Rename',
  'folders.delete': 'Delete folder',
  'folders.deleteConfirm':
    'Delete the folder “{name}”? Its playlists are not deleted: they go back to the main list.',
  'folders.empty':
    'This folder is empty. Move a playlist here from its “…” menu or by dragging it.',
  'folders.notFound': 'This folder no longer exists.',
  'folders.playlistCount': '{count} playlists',
  'folders.playlistCount.one': '1 playlist',
  'playlists.menu': 'More options',
  'playlists.moveToFolder': 'Move to a folder',
  'playlists.moveOut': 'Take out of the folder',
  'playlists.pickFolder': 'Pick a folder',
  'playlists.newFolderHere': 'Create new folder',
  'playlists.merge': 'Merge with another playlist',
  'playlists.mergePick': 'Pick the playlist you want to merge',
  'playlists.coverPick': 'Choose cover',
  'playlists.coverRemove': 'Remove cover',
  'merge.title': 'Merge playlists',
  'merge.explain':
    'The songs of “{source}” will be added to the end of “{target}”. Songs already there are not repeated.',
  'merge.deleteOther': 'Delete “{source}” afterwards',
  'merge.deleteOtherHint': 'Songs are not deleted: they stay in your library.',
  'merge.swap': 'Swap the order',
  'merge.confirm': 'Merge',
  'pin.pin': 'Pin to top',
  'pin.unpin': 'Unpin',
  'pin.pinned': 'Pinned to top',
  'toast.pinFailed': 'Could not pin it. Check your connection and try again.',
  'drag.handle': 'Drag to change its place or move it into a folder',
  'drag.folderHandle': "Drag to change the folder's place in the list",
  'drag.dropRoot': 'Drop here to take it out of the folder',
  'toast.merged': 'Merged: {count} new songs in “{name}”',
  'toast.merged.one': 'Merged: 1 new song in “{name}”',
  'toast.mergeTooBig':
    'They do not fit: merged they would have {total} songs and a playlist holds up to {max}. Remove some from one of them and try again.',
  'toast.movedToFolder': 'Moved to the folder “{name}”',
  'toast.movedOut': 'Taken out of the folder',
  'toast.folderCreated': 'Folder created',
  'toast.coverSaved': 'Cover saved',
  'toast.coverBadImage': 'That image could not be used. Try another photo.',
  'toast.coverStorageFull': 'There is no room to save the cover. Free up some space and try again.',
  'toast.error': 'Something went wrong',
  'toast.playlistTooBig': 'A playlist can hold up to {max} songs. Pick fewer songs.',
  'toast.playlistFull':
    'A playlist can hold up to {max} songs: “{name}” only has room for {free} more.',
  'toast.addedToPlaylist': 'Added to {name}',
  'toast.removedFromPlaylist': 'Removed from {name}',
  'toast.liked': 'Added to Liked songs',
  'toast.unliked': 'Removed from Liked songs',
  'toast.downloaded': 'Downloaded',
  'toast.downloading': 'Downloading {count} songs…',
  'toast.downloadFailed': 'Download failed',
  'toast.downloadRemoved': 'Download removed',
  'toast.deleted': 'Deleted',
  'toast.playlistCreated': 'Playlist created',
  'toast.addedToQueue': 'Added to queue',
  'toast.playNext': 'Will play next',
  'toast.notOffline': 'This song is not downloaded',
  'toast.playbackError': 'Could not play this song',
  'toast.stationSaved': 'Station saved',
  'track.onDevice': 'Saved on this device',
  'setup.title': 'Where should we keep your music?',
  'setup.subtitle':
    'Pick one option. You can change it later in Settings, and nothing is deleted when you do.',
  'setup.recommended': 'Recommended',
  'setup.pros': 'Advantages',
  'setup.cons': 'Keep in mind',
  'setup.choose': 'Use this option',
  'setup.soon': 'Coming in a next version',
  'setup.device.title': 'This device',
  'setup.device.desc':
    'Your music is saved inside the app, on this phone or computer. Nothing to set up.',
  'setup.device.pros': 'No account and no setup|Plays without internet|Completely free',
  'setup.device.cons':
    "Uses this device's free space|Music is only on this device|If you lose the device or uninstall the app, the music is lost",
  'setup.drive.title': 'Google Drive',
  'setup.drive.desc':
    'Your music is saved in your own Google Drive, in a private folder that only this app uses.',
  'setup.drive.pros':
    'Safe if you lose your phone|You can also listen on your computer|Just sign in with Google|The app only sees its own files, not the rest of your Drive',
  'setup.drive.cons':
    '15 GB free, shared with Gmail and Google Photos|Needs internet, except for songs kept for offline listening|In the browser, Google asks for a tap now and then to stay connected',
  'setup.cloudflare.title': 'Cloudflare (advanced)',
  'setup.cloudflare.desc':
    "Your own private music server, on Cloudflare's free plan. Best if someone helps you set it up the first time.",
  'setup.cloudflare.pros':
    'Fastest playback, on every device|10 GB free (about 2,500 songs)|Your phone keeps a selection for offline listening that refreshes by itself',
  'setup.cloudflare.cons':
    'About 10 minutes to set up, with a computer|Cloudflare asks for a card to activate the free plan (nothing is charged within 10 GB)',
  'setup.sizeTitle': 'How much space does music take?',
  'setup.sizeIntro': 'A typical song (3–4 minutes) takes about 4 MB.',
  'setup.sizeSongs': '{songs} songs',
  'setup.sizeNote': 'Tip: your phone shows its free space in Settings → Storage.',
  'pair.urlLabel': 'Address of your Cloudflare app',
  'pair.urlHint': 'It looks like https://aske-stream.your-name.workers.dev',
  'setup.changeTitle': 'Change where your music is stored',
  'setup.changeSubtitle':
    'Nothing is deleted when you change. If you go back to an option you used before, your music will still be there and you will not need to set it up again.',
  'setup.cancel': 'Go back without changing anything',
  'setup.current': 'In use',
  'setup.keep': 'Keep using this',
  'pair.problem.noInternet':
    'There is no internet connection. Check Wi-Fi or mobile data and try again.',
  'pair.problem.unreachable':
    'Your server could not be found at that address. Check it is written correctly (it looks like https://aske-stream.your-name.workers.dev). Tip: open it in the phone browser; if you see the app, the address is right.',
  'pair.problem.blocked':
    'Your server answers but does not let the app in. This usually means it runs an old version: ask whoever set it up to update it (on their computer: npm run deploy).',
  'pair.notAske':
    'Something answers at that address, but it does not look like your Aske Stream. Check the address.',
  'pair.details': 'Technical details (in case someone helps you)',
  'pair.back': 'Choose another option',
  'pair.notSetUp': 'Where do I find the address and the key?',
  'library.import': 'Import files',
  'library.importHint': 'Add songs you already have on this device (MP3, M4A, FLAC, OGG…).',
  'library.emptyDevice':
    'Tap “Import files” to add songs you already have, or use “Download” in the Android app to find them on YouTube.',
  'toast.importing': 'Importing {count} songs…',
  'toast.imported': '{count} songs added',
  'toast.importSkipped': '{count} were already in your library',
  'toast.importFailed': '“{name}” could not be imported',
  'offline.deviceHome':
    'All your music is saved on this device, so it already plays without internet. The automatic changes on this screen are for music kept in Google Drive or Cloudflare.',
  'settings.storage': 'Where your music is stored',
  'settings.storageChange': 'Change',
  'nav.podcasts': 'Podcasts',
  'podcasts.title': 'Podcasts',
  'podcasts.empty':
    'No podcasts yet. Talks, interviews and long videos live here, separate from your music. To move something here, open its ⋮ menu and choose “Move to Podcasts”.',
  'podcasts.episodes': '{count} episodes',
  'podcasts.finished': 'Played',
  'podcasts.left': '{time} left',
  'podcasts.markPlayed': 'Mark as played',
  'podcasts.markUnplayed': 'Mark as not played',
  'podcasts.speed': 'Playback speed',
  'podcasts.back': 'Back 15 seconds',
  'podcasts.forward': 'Forward 30 seconds',
  'track.toPodcasts': 'Move to Podcasts',
  'track.toMusic': 'Move to Music',
  'toast.movedToPodcasts': 'Moved to Podcasts',
  'toast.movedToMusic': 'Moved to Music',
  'queue.title': 'Queue',
  'queue.clear': 'Clear',
  'similar.button': 'Similar songs',
  'similar.buttonAgain': 'Change similar songs',
  'similar.working': 'Looking for similar songs…',
  'similar.added': 'Added {count} similar songs',
  'similar.added.one': 'Added 1 similar song',
  'similar.none': 'We could not find similar songs. Try another song.',
  'similar.offline': 'You need internet to look for similar songs. Connect and try again.',
  'similar.youtubeFailed':
    'YouTube is not responding right now. We have not added anything; try again in a while.',
  'similar.nothingPlaying': 'Play a song and then tap the spark.',
  'similar.sparkLabel': 'Suggested',
  'similar.removed': 'We removed the suggested songs because you changed list',
  'similar.keep': 'Save to my music',
  'similar.tip':
    'The spark marks suggested songs. The ones from YouTube download by themselves and are deleted 15 minutes after they play, unless you tap “Save to my music”.',
  'settings.similarIncludeOwn': 'Similar songs: also include your songs',
  'settings.similarIncludeOwnHint': 'When off, only new songs you do not have yet are added.',
  'similar.preparing': 'Getting this song ready… It takes a few seconds.',
  'similar.couldNotPrepare': 'We could not get “{title}” ready. Moving on to the next one.',
  'similar.noneNew':
    'We could not find new similar songs. Try another song or, in Settings, include your own too.',
  'queue.nextFrom': 'Next from: {name}',
  'queue.next': 'Next up',
  'queue.empty':
    'Nothing else to play. Add songs with “Add to queue” or by swiping a song to the right.',
  'queue.hint': 'Drag ⠿ to change the order. Songs in the queue always play first.',
  'queue.remove': 'Remove',
  'queue.drag': 'Drag to reorder',
  'toast.addedManyToQueue': '{count} songs added to the queue',
  'select.start': 'Select',
  'select.count': '{count} selected',
  'select.all': 'Select all',
  'select.addToPlaylist': 'Playlist',
  'select.queue': 'Queue',
  'select.like': 'Like',
  'select.download': 'Download',
  'select.cancel': 'Cancel selection',
  'select.addTo': 'Add to “{name}”',
  'select.hint': 'Tip: press and hold a song to select several at once.',
  'select.pickHint': 'Tap the songs you want to add to “{name}”, then press the button below.',
  'playlists.addSongs': 'Add songs',
  'toast.likedMany': '{count} songs added to Liked songs',
  'settings.appearance': 'Appearance',
  'settings.theme': 'Light or dark',
  'settings.themeDark': 'Dark',
  'settings.themeLight': 'Light',
  'settings.themeAuto': 'Automatic',
  'settings.themeHint': 'Automatic uses the same mode as your phone or computer.',
  'settings.playback': 'Playback',
  'settings.dataSaver': 'Data saver',
  'settings.dataSaverHint':
    'When you press Play on a list, songs saved on this device play first, and only then the ones that need internet. Tapping a specific song always plays that song.',
  'settings.crossfade': 'Transition between songs',
  'settings.crossfadeHint':
    'The next song starts while the current one fades out. At 0 s, one after another as usual.',
  'settings.crossfadeOff': 'No transition',
  'settings.crossfadeSeconds': '{n} s',
  'settings.crossfadeSeconds.one': '{n} s',
  'radio.httpOnly':
    'This station uses an old kind of connection (http://) that browsers block. It does play in the Android app.',
  'common.settings': 'Settings',
  'playlists.reorder': 'Change order',
  'playlists.reorderDone': 'Done',
  'setup.drive.connect': 'Connect with Google',
  'setup.drive.whatHappens':
    'A Google window will open so you can pick your account and give permission. The app can only see the files it creates itself: the rest of your Drive stays private.',
  'setup.drive.unverified':
    'Google may warn you that the app is not verified. This is normal for free apps like this one: tap “Advanced”, then “Go to Aske Stream (unsafe)” and “Continue”.',
  'setup.drive.unverifiedHelp': 'See the steps in detail',
  'setup.drive.err.canceled':
    'You closed the Google window before finishing. Tap “Connect with Google” to try again.',
  'setup.drive.err.offline':
    'There is no internet connection. Check Wi-Fi or mobile data and try again.',
  'setup.drive.err.notRegistered':
    'Google does not let this copy of the app in because it is not registered with Google yet. It is not your fault: tell whoever gave you the app (they need to register it in Google Cloud; the steps are in docs/google-drive.md).',
  'setup.drive.err.blocked':
    'The browser blocked the Google window, or permission was not given. Allow pop-ups for this page, try again and, in the Google window, tap “Continue” or “Allow”.',
  'setup.drive.err.other':
    'Google did not let the app connect. Try again in a moment; if it keeps happening, open the details and show them to whoever helps you.',
  'toast.importingDrive': 'Uploading {count} songs to your Google Drive…',
  'library.importHintDrive':
    'Upload songs you already have on this device to your Google Drive (MP3, M4A, FLAC, OGG…).',
  'library.emptyDrive':
    'Tap “Import files” to upload songs you already have, or use “Download” in the Android app to find them on YouTube. Everything is kept in your Google Drive.',
  'drive.reconnectText': 'To keep using your Google Drive, Google asks you to confirm it is you.',
  'drive.reconnect': 'Reconnect',
  'drive.reconnectFailed': 'Could not connect to Google. Please try again.',
  'storage.drive': 'Your Google Drive',
  'storage.driveMusic': 'Your music takes {size} ({count} songs)',
  'storage.driveMusic.one': 'Your music takes {size} (1 song)',
  'storage.driveFull': 'Your Google Drive is full: no more songs fit.',
  'storage.driveAlmostFull':
    'Your Google Drive is almost full. Delete songs you no longer listen to, or free up space in Gmail or Google Photos.',
  'storage.driveHint':
    "Google's free 15 GB are shared by Drive, Gmail and Google Photos. The bar shows everything your account uses, not just music.",
  'storage.driveUnavailable': 'Your Google Drive cannot be checked right now (no internet?).',
  'settings.driveDisconnect': 'Disconnect Google Drive',
  'settings.driveDisconnectConfirm':
    'Disconnect your Google account on this device? Your music stays in your Google Drive and nothing is deleted. To come back, choose Google Drive and sign in again.',
  'settings.driveDisconnected': 'Disconnected from Google Drive',
  'copy.title': 'Copy your music',
  'copy.from': 'From: {place}',
  'copy.to': 'To: {place}',
  'copy.place.device': 'This device',
  'copy.place.drive': 'Google Drive',
  'copy.place.cloudflare': 'Cloudflare',
  'copy.offer': 'Shall we copy {count} songs, with your likes, playlists and favourite radios?',
  'copy.offer.one': 'Shall we copy 1 song, with your likes, playlists and favourite radios?',
  'copy.explain':
    'Nothing is deleted from the original place. Your folders and playlist covers are copied too. You can stop at any time: when you tap again it continues where it left off and never copies anything twice. Wi-Fi is best.',
  'copy.start': 'Copy',
  'copy.later': 'Not now',
  'copy.resume': 'Continue copying',
  'copy.cancel': 'Cancel',
  'copy.progress': '{done} of {total}',
  'copy.keepOpen': 'Keep the app open and the screen on until it finishes.',
  'copy.notEnoughSpace':
    'There may not be enough room: about {size} is missing. Free some space at the destination or copy only part of it.',
  'copy.stopped.cancelled': 'You stopped the copy. Tap “Continue copying” whenever you like.',
  'copy.stopped.offline':
    'The internet connection was lost. When it is back, tap “Continue copying”.',
  'copy.stopped.auth':
    'You need to sign in again to the source or destination account. Reconnect and tap “Continue copying”.',
  'copy.stopped.full': 'The destination is full: free some space and tap “Continue copying”.',
  'copy.reconnectGoogle': 'Reconnect with Google',
  'copy.done': 'Done: {copied} copied, {already} were already there.',
  'copy.unsupported':
    '{count} songs will not be copied because Cloudflare only accepts the Opus format (the one from YouTube). They stay where they were.',
  'copy.unsupported.one':
    '1 song will not be copied because Cloudflare only accepts the Opus format (the one from YouTube). It stays where it was.',
  'copy.failed': '{count} songs could not be copied. Tap “Continue copying” to try again.',
  'copy.failed.one': '1 song could not be copied. Tap “Continue copying” to try again.',
  'copy.playlistFull':
    'The playlist “{name}” has {count} songs and they do not all fit at the destination: the first ones that fit were copied.',
  'copy.close': 'Close',
  'copy.fromOther': 'Copy music from another place',
  'copy.nothing': 'There is no music to copy from another place.',

  'sleep.title': 'Sleep timer',
  'sleep.minutes': '{count} min',
  'sleep.seconds': '{count} s',
  'sleep.hours': '{count} h',
  'sleep.custom': 'Other time',
  'sleep.customHint': 'Up to 8 hours',
  'sleep.endOfTrack': 'When the song ends',
  'sleep.remove': 'Remove timer',
  'sleep.change': 'Change the time',
  'sleep.remaining': 'Stops in {time}',
  'sleep.set': 'The music will stop in {time}',
  'sleep.setEndOfTrack': 'The music will stop when this song ends',
  'sleep.stopped': 'Timer: music stopped',
  'sleep.start': 'Start',
  'sleep.hoursLabel': 'Hours',
  'sleep.minutesLabel': 'Minutes',
  ...pairingEn,
  ...sessionsEn,
  ...movedEn,
  ...backupEn,
  ...repairEn,
  ...oldWorkerEn,
  ...updateAndroidEn,
  ...widgetEn,
  ...deviceLinkEn,
  ...lyricsEn,
  ...autoEn,
  ...ytEngineEn,
  ...otherDeviceEn,
  ...shareEn,
  ...parcelEn,
  ...pickEn,
  ...jamEn,
  ...statsEn,
  ...studyEn,
  ...groupsEn,
  ...podcastsEn,
  ...playbackEn,
  ...libraryScopeEn,
  ...dlEn,
  ...downloadsEn,
  ...jamRemoteEn,
  ...groupListEn,
  ...groupLookEn,
  ...cloudflareSetupEn,
  ...youtubeMoreEn,
  ...spotifyGuideEn,
  ...spotifyStartEn,
  ...spotifyRunEn,
  ...spotifySendEn,
  ...spotifyAccessEn,
  ...importHubEn,
  ...exportOutEn,
  ...spotifyViewEn,
  ...recommendEn,
  ...settingsMenuEn,
  ...radioLiveEn,
  ...posterEn,
  ...noticesEn,
  ...insightsEn,
  ...radioEditEn,
  ...radioHomeEn,
  ...storiesEn,
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
