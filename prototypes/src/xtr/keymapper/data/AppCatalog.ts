export interface LaunchableApp {
  name: string;
  packageName: string;
  image: string;
}

export const APP_CATALOG: LaunchableApp[] = [
  {
    name: "Call of Duty: Mobile",
    packageName: "com.activision.callofduty.shooter",
    image: "https://play-lh.googleusercontent.com/4KLtYEExeMc9gcYZz1BgAiV87IZ8onX3aGld_lJ8xMydt1MP7m--a6dn0aGNMemq-IiwGrrhqt81TA-Qbve8=w240-h480"
  },
  {
    name: "Free Fire MAX",
    packageName: "com.dts.freefiremax",
    image: "https://play-lh.googleusercontent.com/SDYv1Th3VdjfM0MwObMIvH3L2I2owroB3leEtbMrFJZYRklHroxw_AspZZmno_8DBdiar3d03kHsyjBsnvcdlg=w240-h480"
  },
  {
    name: "Block Strike",
    packageName: "com.shootergamesonline.blockstrike",
    image: "https://play-lh.googleusercontent.com/P2wyj2GqMVxXN0SWAMbWke1oNieUL7nKBNcmxX7aSI84MO-DsNh_DUN3ZbJ25ucIfiCHYPVRNB8c8joGMyLyeA=w240-h480"
  },
  {
    name: "Free Fire",
    packageName: "com.dts.freefireth",
    image: "https://play-lh.googleusercontent.com/JT88XmsHoGDio7FxONwh382DhuTxuccfMmWFDtRBFjilySzNqWOCxUhqm8IhBKzQSwVrW2HWp_XvSgKFwi3ETA=w240-h480"
  },
  {
    name: "Mobile Legends: Bang Bang",
    packageName: "com.mobile.legends",
    image: "https://play-lh.googleusercontent.com/Op7v9XdsyxjrKImMD5RLyiLRCAHs3DMQFANwfsuMTw1hq0lH4j8tOqD3Fd7zyr4ixmC0xoqqRkQDBjAd46NsFQ=w240-h480"
  },
  {
    name: "League of Legends: Wild Rift",
    packageName: "com.riotgames.league.wildrift",
    image: "https://play-lh.googleusercontent.com/7-kbcpgrCOE1mleJ9g0d61sJeoqKcQRIj4iFvJ8DjPlRIfocOWfOQsXzKWw2I5oHySVdbjR2fvzfCCz1FYQ-RQ=w240-h480"
  },
  {
    name: "Garena Delta Force",
    packageName: "com.garena.game.df",
    image: "https://play-lh.googleusercontent.com/JeXWmt6zPqeb8KtLnULXWpYG9l6syolkbks5N2T4RX2D5vAqSnrnVG0nY4aN0ZqpgJezfruup_naTlXU3osuow=w240-h480"
  }
];
