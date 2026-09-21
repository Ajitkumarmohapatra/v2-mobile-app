'use strict';

const {
  withAndroidStyles,
  withDangerousMod,
  withMod,
} = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

const ART_DIR = 'assets/images/splash';
const THEMES = ['light', 'dark'];
const MARKER_WIDTH = 200;
const MARKER_HEIGHT = 80;

const ANDROID_RES_DIR = 'app/src/main/res';
const ANDROID_DRAWABLE = 'splash_trust_markers';
const ANDROID_SPLASH_THEME = 'Theme.App.SplashScreen';
const ANDROID_BRANDING_ATTR = 'android:windowSplashScreenBrandingImage';
const ANDROID_DRAWABLE_BUCKETS = {
  light: 'drawable-xxxhdpi',
  dark: 'drawable-night-xxxhdpi',
};

const IOS_IMAGE = 'SplashTrustMarkers';
const IOS_ID_PREFIX = 'BLINK-Trust';
const IOS_VIEW_ID = `${IOS_ID_PREFIX}Markers`;
const IOS_BOTTOM_INSET = 24;
const IOS_IMAGESET_CONTENTS = {
  images: [
    { idiom: 'universal', filename: 'light.png' },
    {
      idiom: 'universal',
      filename: 'dark.png',
      appearances: [{ appearance: 'luminosity', value: 'dark' }],
    },
  ],
  info: { version: 1, author: 'expo' },
};

async function copyArt(projectRoot, theme, destination) {
  const source = path.join(projectRoot, ART_DIR, `trust-markers-${theme}.png`);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(source, destination);
}

function withAndroidBrandingStyle(config) {
  return withAndroidStyles(config, (mod) => {
    const styles = mod.modResults.resources.style ?? [];
    const splashTheme = styles.find(
      (style) => style.$.name === ANDROID_SPLASH_THEME,
    );
    if (!splashTheme) {
      throw new Error(
        `[withSplashTrustMarkers] No ${ANDROID_SPLASH_THEME} style. Register ` +
          'this plugin before expo-splash-screen in app.json.',
      );
    }

    const otherItems = (splashTheme.item ?? []).filter(
      (item) => item.$.name !== ANDROID_BRANDING_ATTR,
    );
    splashTheme.item = [
      ...otherItems,
      {
        $: { name: ANDROID_BRANDING_ATTR },
        _: `@drawable/${ANDROID_DRAWABLE}`,
      },
    ];
    return mod;
  });
}

function withAndroidBrandingDrawables(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const { projectRoot, platformProjectRoot } = mod.modRequest;
      const resDir = path.join(platformProjectRoot, ANDROID_RES_DIR);
      for (const theme of THEMES) {
        const bucket = ANDROID_DRAWABLE_BUCKETS[theme];
        const destination = path.join(
          resDir,
          bucket,
          `${ANDROID_DRAWABLE}.png`,
        );
        await copyArt(projectRoot, theme, destination);
      }
      return mod;
    },
  ]);
}

function withIosImageset(config) {
  return withDangerousMod(config, [
    'ios',
    async (mod) => {
      const { projectRoot, platformProjectRoot, projectName } = mod.modRequest;
      const imagesetDir = path.join(
        platformProjectRoot,
        projectName,
        'Images.xcassets',
        `${IOS_IMAGE}.imageset`,
      );
      for (const theme of THEMES) {
        await copyArt(
          projectRoot,
          theme,
          path.join(imagesetDir, `${theme}.png`),
        );
      }
      await fs.writeFile(
        path.join(imagesetDir, 'Contents.json'),
        `${JSON.stringify(IOS_IMAGESET_CONTENTS, null, 2)}\n`,
      );
      return mod;
    },
  ]);
}

function findSplashView(document) {
  const view =
    document?.scenes?.[0]?.scene?.[0]?.objects?.[0]?.viewController?.[0]
      ?.view?.[0];
  if (!view?.$?.id) {
    throw new Error(
      '[withSplashTrustMarkers] Could not find the splash view in the ' +
        'generated storyboard.',
    );
  }
  return view;
}

function findSafeAreaId(view) {
  const safeArea = (view.viewLayoutGuide ?? []).find(
    (guide) => guide.$?.key === 'safeArea',
  );
  if (!safeArea?.$?.id) {
    throw new Error(
      '[withSplashTrustMarkers] The splash storyboard has no safe area to ' +
        'pin the markers above.',
    );
  }
  return safeArea.$.id;
}

function trustMarkersImageView() {
  return {
    $: {
      id: IOS_VIEW_ID,
      userLabel: 'Trust markers',
      image: IOS_IMAGE,
      contentMode: 'scaleAspectFit',
      userInteractionEnabled: 'NO',
      translatesAutoresizingMaskIntoConstraints: 'NO',
    },
    constraints: [
      {
        constraint: [
          {
            $: {
              firstAttribute: 'width',
              constant: String(MARKER_WIDTH),
              id: `${IOS_ID_PREFIX}Width`,
            },
          },
          {
            $: {
              firstAttribute: 'height',
              constant: String(MARKER_HEIGHT),
              id: `${IOS_ID_PREFIX}Height`,
            },
          },
        ],
      },
    ],
  };
}

function trustMarkersPositionConstraints(viewId, safeAreaId) {
  return [
    {
      $: {
        firstItem: IOS_VIEW_ID,
        firstAttribute: 'centerX',
        secondItem: viewId,
        secondAttribute: 'centerX',
        id: `${IOS_ID_PREFIX}CenterX`,
      },
    },
    {
      $: {
        firstItem: safeAreaId,
        firstAttribute: 'bottom',
        secondItem: IOS_VIEW_ID,
        secondAttribute: 'bottom',
        constant: String(IOS_BOTTOM_INSET),
        id: `${IOS_ID_PREFIX}Bottom`,
      },
    },
  ];
}

function addImageViewToSplash(view) {
  if (!view.subviews) view.subviews = [{}];
  const subviews = view.subviews[0];
  const otherImageViews = (subviews.imageView ?? []).filter(
    (image) => image.$?.id !== IOS_VIEW_ID,
  );
  subviews.imageView = [...otherImageViews, trustMarkersImageView()];
}

function addPositionConstraintsToSplash(view, safeAreaId) {
  if (!view.constraints) view.constraints = [{}];
  const layout = view.constraints[0];
  const otherConstraints = (layout.constraint ?? []).filter(
    (entry) => !String(entry.$?.id ?? '').startsWith(IOS_ID_PREFIX),
  );
  layout.constraint = [
    ...otherConstraints,
    ...trustMarkersPositionConstraints(view.$.id, safeAreaId),
  ];
}

function addImageResourceToStoryboard(document) {
  if (!document.resources) document.resources = [{}];
  const resources = document.resources[0];
  const otherImages = (resources.image ?? []).filter(
    (image) => image.$?.name !== IOS_IMAGE,
  );
  resources.image = [
    ...otherImages,
    {
      $: {
        name: IOS_IMAGE,
        width: String(MARKER_WIDTH),
        height: String(MARKER_HEIGHT),
      },
    },
  ];
}

function withIosStoryboardImage(config) {
  return withMod(config, {
    platform: 'ios',
    mod: 'splashScreenStoryboard',
    action: (mod) => {
      const document = mod.modResults.document;
      const view = findSplashView(document);
      const safeAreaId = findSafeAreaId(view);

      addImageViewToSplash(view);
      addPositionConstraintsToSplash(view, safeAreaId);
      addImageResourceToStoryboard(document);
      return mod;
    },
  });
}

module.exports = function withSplashTrustMarkers(config) {
  config = withAndroidBrandingStyle(config);
  config = withAndroidBrandingDrawables(config);
  config = withIosImageset(config);
  config = withIosStoryboardImage(config);
  return config;
};
