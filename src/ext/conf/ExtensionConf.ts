import { ArConfirmationStrategy } from '@src/common/enums/ArConfirmationStrategy.enum';
import AspectRatioType from '@src/common/enums/AspectRatioType.enum';
import CropModePersistence from '@src/common/enums/CropModePersistence.enum';
import EmbeddedContentSettingsOverridePolicy from '@src/common/enums/EmbeddedContentSettingsOverridePolicy.enum';
import ExtensionMode from '@src/common/enums/ExtensionMode.enum';
import { InputHandlingMode } from '@src/common/enums/InputHandlingMode.enum';
import { PlayerDetectionMode } from '@src/common/enums/PlayerDetectionMode.enum';
import { SiteSupportLevel } from '@src/common/enums/SiteSupportLevel.enum';
import StretchType from '@src/common/enums/StretchType.enum';
import VideoAlignmentType from '@src/common/enums/VideoAlignmentType.enum';
import { ArVariant } from '@src/common/interfaces/ArInterface';
import { MenuPosition } from '@src/common/interfaces/ClientUiMenu.interface';
import SettingsInterface from '@src/common/interfaces/SettingsInterface';
import Debug from '@src/ext/conf/Debug';
import { AardPollingOptions } from '@src/ext/module/aard/enums/aard-polling-options.enum';
import { AardSubtitleCropMode } from '@src/ext/module/aard/enums/aard-subtitle-crop-mode.enum';

if(Debug.debug)
  console.log("Loading: ExtensionConf.js");

const ExtensionConf: SettingsInterface = {
  dev: {
    loadFromSnapshot: false,
  },


  aard: {
    aardType: 'auto',
    useLegacy: false,

    polling: {
      runInBackgroundTabs: AardPollingOptions.Reduced,
      runOnSmallVideos: AardPollingOptions.Reduced
    },

    letterboxOrientationScan: {
      letterboxLimit: 8,
      pillarboxLimit: 8
    },

    scan: {
      scanLinesAfterFirstNonDark: 16,
    },

    stability: {
      confirmationStrategy: ArConfirmationStrategy.ConsecutiveScans,
      arSampleCount: 3, // we need to detect aspect ratio on this many consecutive scans before applying
      arConfirmationTime: 1000,  // we need to hold detected aspect ratio for this many ms before applying
      arTolerance: 0.025,        // allowed difference in aspect ratio (%)
      applyOnStableDelta: true,  // allows StableDelta as a fallback on other confirmation strategies
      deltaSampleInterval: 3,
      deltaSampleCount: 3,  // number of consecutive deltas required for stability
      deltaTolerance: 0.05, // tolerance (%)
    },

    transitions: {
      enabled: true,
      microCorrections: {
        enabled: true,
        stableFor: 5000,
        transitionTime: 5000,
      },
      smallCorrections: {
        enabled: true,
        maxDelta: 12,
        transitionTime: 666,
      },
    },

    levels: {
      blackLevel: 48,
      levelThreshold: 24,

      fullScale: {
        weakImage: 4,
        image: 8,
        subtitleLow: 64,
        subtitleHigh: 192,
      },
      limitedScale: {
        weakImage: 8,
        image: 16,
        subtitleLow: 64,
        subtitleHigh: 160,
      }
    },

    limits: {
      maxLetterboxOffset: 8, // Upper and lower letterbox can be different by this many lines
      minAr: 0.42,  // 21:9 vertical ... ish
      maxAr: 4.2,   // something random. Real world examples:
                    //    * Ultra Panavision format goes up to 2.76
                    //    * How The West Was Won (1962) goes up to 2.89
                    //    * Video for Laibach: The Whistleblowers is probably the widest you can legitimately get at 3.756
                    //    * Napoleon (1927) gets up to 4:1 (allegedly)
                    // I think there's absolutely no legitimate content that goes beyond that
    },

    subtitles: {
      subtitleCropMode: AardSubtitleCropMode.ResetAR,
      resumeAfter: 5000,
      scanSpacing: 5,
      scanMargin: 0.25,

      maxPhasesTotal: 32,
      maxPhasesPerType: 16,
      maxValidLetter: 12,

      subtitleSubpixelThresholdOff: 8,
      subtitleSubpixelThresholdOn: 192,
      minDetections: 8,
      minImageLineDetections: 8,
      stopAfterDetections: 12,

      refiningScanSpacing: 8,
      refiningScanInitialIterations: 12,

      maxPotentialSubtitleMisalignment: 32,

      stability: {
        confirmationScans: 5,
        scanLines: 3,
        confirmationScanInterval: 1,
        phaseLengthTolerance: 1,
      }
    },

    earlyStopOptions: {
      stopAfterFirstDetection: false,
      stopAfterTimeout: false,
      stopTimeout: 30,
    },

    disabledReason: "",       // if automatic aspect ratio has been disabled, show reason
    allowedArVariance: 3,     // amount by which old ar can differ from the new (in lines on sample canvas — top edge movement + bottom edge movement)
    timers: {                 // autodetection frequency
      playing: 0,             // while playing
      playingReduced: 5000,   // while playing at small sizes
      paused: 3000,           // while paused
      error: 3000,            // after error
    },
    autoDisable: {            // settings for automatically disabling the extension
      onFirstChange: false,       // disable once we have a stable aspect ratio
      ifNotChanged: false,        // disable if Ar hasn't changed for this long
      ifNotChangedTimeout: 20000, // if user enables ifNotChangedTimeout, we default to 20s
      ifSubtitles: false,         // disable if subtitles are detected
    },
    canvasDimensions: {
      blackframeCanvas: {   // smaller than sample canvas, blackframe canvas is used to recon for black frames
                            // it's not used to detect aspect ratio by itself, so it can be tiny af
        width: 16,
        height: 9,
      },
      sampleCanvas: {   // size of image sample for detecting aspect ratio. Bigger size means more accurate results,
                            // at the expense of performance
        width: 640,
        height: 360,
      },
    },

    blackLevels: {
      defaultBlack: 16,
      blackTolerance: 16,
      imageDelta: 16,
    },
    sampling: {
      edgePosition: 0.25,
      staticCols: 16,      // we take a column at [0-n]/n-th parts along the width and sample it
      randomCols: 0,      // we add this many randomly selected columns to the static columns
      staticRows: 9,      // forms grid with staticSampleCols. Determined in the same way. For black frame checks
    },
  },

  ui: {
    inPlayer: {
      minEnabledWidth: 0.75,
      minEnabledHeight: 0.75,
      activation: 'player',
      activateWithCtrl: true,
      activationDistance: 100,
      activationDistanceUnits: '%',
      activatorAlignment: MenuPosition.Left,
      activatorPadding: {x: 16, y: 16},
      activatorPaddingUnit: {x: 'px', y: 'px'},
      triggerZoneDimensions: {
        width: 0.5,
        height: 0.5,
        offsetX: -50,
        offsetY: 0
      }
    },
    popup: {
    },
    general: {
      showAdvancedOptions: false,
    },
    dev: {
      aardDebugOverlay: {
        showOnStartup: false,
        showDetectionDetails: true
      }
    }
  },

  crop: {
    currentVariant: ArVariant.Default,
  },
  zoom: {
    minLogZoom: -1,
    maxLogZoom: 3,
    announceDebounce: 200     // we wait this long before announcing new zoom
  },
  miscSettings: {
    mousePan: {
      enabled: false
    },
    mousePanReverseMouse: false,
  },
  stretch: {
    default: {
      type: StretchType.NoStretch
    },
    conditionalDifferencePercent: 0.05  // black bars less than this wide will trigger stretch
                                        // if mode is set to '1'. 1.0=100%
  },
  resizer: {
    setStyleString: {
      maxRetries: 3,
      retryTimeout: 200
    }
  },
  pageInfo: {
    timeouts: {
      urlCheck: 200,
      rescan: 1500
    }
  },
  commands: generateCommands(),
  mouseOptions: {
    shiftPan: true,
    ctrlPan: false,
    shiftZoom: false,
    invertPan: false,
    invertZoom: false,
    zoomSensitivity: 1,
  },
  whatsNewChecked: true,
  newFeatureTracker: {
  },
  // -----------------------------------------
  //       ::: SITE CONFIGURATION :::
  // -----------------------------------------
  // Config for a given page:
  //
  // <hostname> : {
  //    status: <option>              // should extension work on this site?
  //    arStatus: <option>            // should we do autodetection on this site?
  //
  //    defaultAr?: <ratio>          // automatically apply this aspect ratio on this side. Use extension defaults if undefined.
  //    stretch? <stretch mode>       // automatically stretch video on this site in this manner
  //    videoAlignment? <left|center|right>
  //
  //    type: <official|community|user-added>  // 'official' — blessed by Tam.
  //                                           // 'community' — blessed by people sending me messages.
  //                                           // 'user-added' — user-defined (not here)
  //    override: <true|false>                 // override user settings for this site on update
  // }
  //
  // Valid values for options:
  //
  //     status, arStatus, statusEmbedded:
  //
  //    * enabled     — always allow, full
  //    * basic       — allow, but only the basic version without playerData
  //    * default     — allow if default is to allow, block if default is to block
  //    * disabled    — never allow
  //
  sites: {
    '@global': {                            // global defaults. Possible options will state site-only options in order
                                            // to avoid writing this multiple times. Tags:
                                            //      #g — only available in @global
                                            //      #s   — only available for specific site
      enable: ExtensionMode.All,
      enableAard: ExtensionMode.Theater,
      enableKeyboard: InputHandlingMode.Enabled,
      enableUI: ExtensionMode.FullScreen,

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      overrideWhenEmbedded: EmbeddedContentSettingsOverridePolicy.Never,          // Usually, less-than-legitimate websites embed content from different domains.
                                                                                  // Setting this to 'always' would ensure embedded content always uses extension's
                                                                                  // default settings. It is presumed most people are too dumb to visit "for embedded sizes"
                                                                                  // part of the popup, and those who aren't will prolly find that annoying.

      defaultType: SiteSupportLevel.Unknown,
      persistCSA: CropModePersistence.Disabled,

      defaults: {
        crop: {type: AspectRatioType.Automatic},
        cropFit: ArVariant.FitVideo,
        cropFitAard: ArVariant.FitVideo,
        stretch: {type: StretchType.NoStretch},
        alignment: {x: VideoAlignmentType.Center, y: VideoAlignmentType.Center},
      },

      activeDOMConfig: '@auto',
      DOMConfig: {
        '@auto': {
          type: SiteSupportLevel.Unknown,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
              // ancestorIndex: 1,      // we leave those on undefined,
              // querySelectors: '',
            }
          }
        }
      }
    },
    "@empty": {                                 // New site configs start with this object as template.
      defaultType: SiteSupportLevel.Unknown,

      enable: ExtensionMode.Default,
      enableAard: ExtensionMode.Default,
      enableKeyboard: InputHandlingMode.Enabled,
      enableUI: ExtensionMode.Default,
      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.Default,
      overrideWhenEmbedded: EmbeddedContentSettingsOverridePolicy.Default,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      persistCSA: CropModePersistence.Default,

      activeDOMConfig: '@empty',
      DOMConfig: {
        '@empty': {
          type: SiteSupportLevel.UserDefined,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
              // ancestorIndex: 1,
              // querySelectors: '',
            },
            video: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
              // ancestorIndex: 1,
              // querySelectors: '',
            }
          },
        }
      }
    },
    "www.youtube.com": {
      enable: ExtensionMode.All,
      enableAard: ExtensionMode.All,
      enableKeyboard: InputHandlingMode.Default,
      enableUI:  ExtensionMode.Default,

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      overrideWhenEmbedded: EmbeddedContentSettingsOverridePolicy.Always,
      override: false,                  // ignore value localStorage in favour of this
      type: SiteSupportLevel.OfficialSupport,                 // is officially supported? (Alternatives are 'community' and 'user-defined')
      defaultType: SiteSupportLevel.OfficialSupport,          // if user mucks around with settings, type changes to 'user-defined'.
                                        // We still want to know what the original type was, hence defaultType

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      activeDOMConfig: '@official',
      DOMConfig: {
        '@official': {
          type: SiteSupportLevel.OfficialSupport,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.QuerySelectors,
              allowAutoFallback: true,
              querySelectors: "#movie_player, #player, #c4-player",
            }
          }
        }
      }
    },
    "www.youtube-nocookie.com": {
      enable: ExtensionMode.All,
      enableAard: ExtensionMode.All,
      enableKeyboard: InputHandlingMode.Default,
      enableUI: ExtensionMode.FullScreen,

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      overrideWhenEmbedded: EmbeddedContentSettingsOverridePolicy.Always,

      override: false,                  // ignore value localStorage in favour of this
      type: SiteSupportLevel.OfficialSupport,                 // is officially supported? (Alternatives are 'community' and 'user-defined')
      defaultType: SiteSupportLevel.OfficialSupport,          // if user mucks around with settings, type changes to 'user-defined'.
                                        // We still want to know what the original type was, hence defaultType

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      activeDOMConfig: '@official',
      DOMConfig: {
        '@official': {
          type: SiteSupportLevel.OfficialSupport,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.QuerySelectors,
              allowAutoFallback: true,
              querySelectors: "#movie_player, #player, #c4-player",
            }
          }
        }
      }
    },
    "www.netflix.com" : {
      enable: ExtensionMode.Theater,
      enableAard: ExtensionMode.Disabled,
      enableKeyboard: InputHandlingMode.Default,
      enableUI:  ExtensionMode.All,
      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      override: false,
      type: SiteSupportLevel.CommunitySupport,
      defaultType: SiteSupportLevel.CommunitySupport,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      DOMConfig: {
        '@community': {
          type: SiteSupportLevel.CommunitySupport,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
              // ancestorIndex: 1,
              // querySelectors: '',
              // customCSS: ''
            }
          }
        }
      }
    },
    "www.disneyplus.com" : {
      enable: ExtensionMode.Theater,
      enableAard: ExtensionMode.Theater,
      enableKeyboard: InputHandlingMode.Default,
      enableUI: ExtensionMode.FullScreen,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      type: SiteSupportLevel.CommunitySupport,
      defaultType: SiteSupportLevel.CommunitySupport,
      activeDOMConfig: '@community-mstefan99',
      DOMConfig: {
        '@community-mstefan99': {
          type: SiteSupportLevel.OfficialSupport,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.QuerySelectors,
              allowAutoFallback: true,
              querySelectors: ".btm-media-player",
            },
            video: {
              detectionMode: PlayerDetectionMode.QuerySelectors,
              allowAutoFallback: true,
              querySelectors: ".btm-media-client-element"
            }
          },
          // customCss: ".hudson-container { height: 100%; }"
        }
      }
    },
    "www.amazon.com": {
      enable: ExtensionMode.Default,
      enableAard: ExtensionMode.Default,
      enableKeyboard: InputHandlingMode.Enabled,
      enableUI: ExtensionMode.Default,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.Default,
      overrideWhenEmbedded: EmbeddedContentSettingsOverridePolicy.Default,
      type: SiteSupportLevel.CommunitySupport,
      defaultType: SiteSupportLevel.CommunitySupport,
      persistCSA: CropModePersistence.Default,
      activeDOMConfig: "@community",
      DOMConfig: {
        "@community": {
          type: SiteSupportLevel.CommunitySupport,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true
            }
          }
        },
      },
    },
    "www.twitch.tv": {
      enable: ExtensionMode.All,
      enableAard: ExtensionMode.All,
      enableKeyboard: InputHandlingMode.Default,
      enableUI: ExtensionMode.FullScreen,

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      type: SiteSupportLevel.OfficialSupport,
      defaultType: SiteSupportLevel.OfficialSupport,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      activeDOMConfig: '@official',
      DOMConfig: {
        '@official': {
          type: SiteSupportLevel.OfficialSupport,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.QuerySelectors,
              allowAutoFallback: true,
              querySelectors: "#movie_player, #player, #c4-player",
            }
          }
        }
      }
    },
    "old.reddit.com" : {
      enable: ExtensionMode.Disabled,
      enableAard: ExtensionMode.Disabled,
      enableKeyboard: InputHandlingMode.Disabled,
      enableUI: ExtensionMode.Disabled,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.Never,
      type: SiteSupportLevel.OfficialBlacklist,
      defaultType: SiteSupportLevel.OfficialBlacklist,
    },
    "www.reddit.com" : {
      enable: ExtensionMode.Disabled,
      enableAard: ExtensionMode.Disabled,
      enableKeyboard: InputHandlingMode.Disabled,
      enableUI: ExtensionMode.Disabled,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.Never,
      type: SiteSupportLevel.OfficialBlacklist,
      defaultType: SiteSupportLevel.OfficialBlacklist,
    },
    "imgur.com": {
      enable: ExtensionMode.Disabled,
      enableAard: ExtensionMode.Disabled,
      enableKeyboard: InputHandlingMode.Disabled,
      enableUI: ExtensionMode.Disabled,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.Never,
      type: SiteSupportLevel.OfficialBlacklist,
      defaultType: SiteSupportLevel.OfficialBlacklist,
    },
    "www.wakanim.tv": {
      enable: ExtensionMode.All,
      enableAard: ExtensionMode.All,
      enableKeyboard: InputHandlingMode.Default,
      enableUI: ExtensionMode.FullScreen,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      type: SiteSupportLevel.CommunitySupport,
      defaultType: SiteSupportLevel.CommunitySupport,
      activeDOMConfig: '@community',
      DOMConfig: {
        '@community': {
          type: SiteSupportLevel.CommunitySupport,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.QuerySelectors,
              allowAutoFallback: true,
              querySelectors: "#jwplayer-container"
            }
          }
        }
      },
    },
    "app.plex.tv": {
      enable: ExtensionMode.Theater,
      enableAard: ExtensionMode.Theater,
      enableKeyboard: InputHandlingMode.Default,
      enableUI: ExtensionMode.FullScreen,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      type: SiteSupportLevel.CommunitySupport,
      defaultType: SiteSupportLevel.CommunitySupport,
    },
    "metaivi.com": {
      enable: ExtensionMode.Theater,
      enableAard: ExtensionMode.Theater,
      enableKeyboard: InputHandlingMode.Default,
      enableUI: ExtensionMode.FullScreen,
      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },
      type: SiteSupportLevel.CommunitySupport,
      defaultType: SiteSupportLevel.CommunitySupport,
    },
    "piped.kavin.rocks": {
      enable: ExtensionMode.Theater,
      enableAard: ExtensionMode.Theater,
      enableKeyboard: InputHandlingMode.Default,
      enableUI: ExtensionMode.FullScreen,

      defaults: {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      },

      applyToEmbeddedContent: EmbeddedContentSettingsOverridePolicy.UseAsDefault,
      type: SiteSupportLevel.CommunitySupport,
      defaultType: SiteSupportLevel.CommunitySupport,
    },
  }
}

export function generateCommands() {
  const sourceCropCmd = [{
    action: 'set-ar',
    label: 'Automatic',
    comment: 'Automatically detect aspect ratio',
    arguments: {
      type: AspectRatioType.Automatic
    },
    shortcut: {
      key: 'a',
      code: 'KeyA',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      onKeyUp: true,
      onKeyDown: false,
    }
  }, {
    action: 'set-ar',
    label: 'Initial',
    arguments: {
      type: AspectRatioType.Reset
    },
    shortcut: {
      key: 'r',
      code: 'KeyR',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      onKeyUp: true,
      onKeyDown: false,
    }
  }, {
    action: 'set-ar',
    label: 'Cycle',
    comment: 'Cycle through crop options',
    arguments: {
      type: AspectRatioType.Cycle
    },
    shortcut: {
      key: 'c',
      code: 'KeyC',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      onKeyUp: true,
      onKeyDown: false,
    }
  },{
    action: 'set-ar',
    label: 'Cover',
    comment: 'Ensures video covers the player element',
    arguments: {
      type: AspectRatioType.Cover
    },
    shortcut: {
      key: 'w',
      code: 'KeyW',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      onKeyUp: true,
      onKeyDown: false,
    }
  }, {
    action: 'set-ar',
    label: '21:9',
    comment: 'Crop for 21:9 aspect ratio (1:2.39)',
    arguments: {
      type: AspectRatioType.Fixed,
      ratio: 2.39
    },
    shortcut: {
      key: 'd',
      code: 'KeyD',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      onKeyUp: false,
      onKeyDown: true,
    }
  }, {
    action: 'set-ar',
    label: '18:9',
    comment: 'Crop for 18:9 aspect ratio (1:2)',
    arguments: {
      type: AspectRatioType.Fixed,
      ratio: 1.78
    },
  }, {
    action: 'set-ar',
    label: '1.85:1',
    comment: 'Crop for 1.85:1 aspect ratio (1:1.85)',
    arguments: {
      type: AspectRatioType.Fixed,
      ratio: 1.85
    },
  }, {
    action: 'set-ar',
    label: '32:9',
    comment: 'Crop for 32:9 aspect ratio',
    arguments: {
      type: AspectRatioType.Fixed,
      ratio: 3.56
    },
    shortcut: {
      key: 's',
      code: 'KeyS',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      onKeyUp: false,
      onKeyDown: true,
    }
  }, {
    action: 'set-ar',
    label: '4:3',
    comment: '4:3',
    arguments: {
      type: AspectRatioType.Fixed,
      ratio: 1.33
    }
  }, {
    action: 'set-ar',
    label: '16:9',
    comment: '16:9',
    arguments: {
      type: AspectRatioType.Fixed,
      ratio: 1.77
    }
  }, {
    action: 'set-ar',
    label: '1.9:1',
    comment: '1.9:1',
    arguments: {
      type: AspectRatioType.Fixed,
      ratio: 1.9
    }
  }];
  const generatedCropCmd = [];

  for (const cropOption of sourceCropCmd) {
    const rawCmd = { ...cropOption };
    delete rawCmd.shortcut;

    generatedCropCmd.push(cropOption);

    if (cropOption.arguments.type !== AspectRatioType.Reset && cropOption.arguments.type !== AspectRatioType.Cover) {
      generatedCropCmd.push({...rawCmd, arguments: {...rawCmd.arguments, variant: ArVariant.FitVideo}});
      generatedCropCmd.push({...rawCmd, arguments: {...rawCmd.arguments, variant: ArVariant.None}});
      generatedCropCmd.push({...rawCmd, arguments: {...rawCmd.arguments, variant: ArVariant.FillFrame}});
    }
  }

  const commands = {
    crop: generatedCropCmd,
    stretch: [{
      action: 'set-stretch',
      label: 'None',
      arguments: {
        type: StretchType.NoStretch
      }
    }, {
      action: 'set-stretch',
      label: 'Basic',
      comment: 'There\'s literally no legitimate reason to use this option',
      arguments: {
        type: StretchType.Basic
      }
    }, {
      action: 'set-stretch',
      label: 'Hybrid',
      comment: 'Applies crop first, then stretches to fill the remainder of the screen',
      arguments: {
        type: StretchType.Hybrid
      }
    }, {
      action: 'set-stretch',
      label: 'Thin edge',
      comment: 'Applies crop first. If only narrow black borders exist, the video will be stretched to cover the remainder of the screen. However, if stretching would be substantial, the video will NOT be stretched.',
      arguments: {
        type: StretchType.Conditional,
        limit: 0.1,
      },
    }, {
      action: 'set-stretch',
      label: 'To 16:9',
      comment: 'Applies crop first, then stretches video to 16:9.',
      arguments: {
        type: StretchType.FixedSource,
        ratio: 1.77,
      }
    }, {
      action: 'set-stretch',
      label: 'To 4:3',
      comment: 'Applies crop first, then stretches video to 4:3',
      arguments: {
        type: StretchType.FixedSource,
        ratio: 1.33
      }
    }, {
      action: 'set-stretch',
      label: 'Default',
      comment: 'Uses the default stretch mode',
      arguments: {
        type: StretchType.Default
      }
    }],
    zoom: [{
      action: 'change-zoom',
      label: '+5%',
      arguments: {
        zoom: 0.05
      },
      shortcut: {
        key: 'z',
        code: 'KeyY',
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        onKeyUp: true,
        onKeyDown: false,
      },
      internalOnly: true,
      actionId: 'change-zoom-10in'
    }, {
      action: 'change-zoom',
      label: '-5%',
      arguments: {
        zoom: -0.05
      },
      shortcut: {
        key: 'u',
        code: 'KeyU',
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        onKeyUp: true,
        onKeyDown: false,
      },
      internalOnly: true,
      actionId: 'change-zoom-10out'
    }, {
      action: 'set-zoom',
      label: 'Reset',
      shortcut: {
        key: 'r',
        code: 'KeyR',
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        onKeyUp: true,
        onKeyDown: false,
      },
      arguments: {
        zoom: 1,
      },
      internalOnly: true,
      actionId: 'set-zoom-reset'
    }],
    pan: [{
      action: 'set-alignment',
      label: 'Top left',
      arguments: {
        x: VideoAlignmentType.Left,
        y: VideoAlignmentType.Top
      },
      internalOnly: true,
      actionId: 'set-alignment-top-left'
    }, {
      action: 'set-alignment',
      label: 'Top center',
      arguments: {
        x: VideoAlignmentType.Center,
        y: VideoAlignmentType.Top
      },
      internalOnly: true,
      actionId: 'set-alignment-top-center',
    }, {
      action: 'set-alignment',
      label: 'Top right',
      arguments: {
        x: VideoAlignmentType.Right,
        y: VideoAlignmentType.Top
      },
      internalOnly: true,
      actionId: 'set-alignment-top-right'
    }, {
      action: 'set-alignment',
      label: 'Center left',
      arguments: {
        x: VideoAlignmentType.Left,
        y: VideoAlignmentType.Center
      },
      internalOnly: true,
      actionId: 'set-alignment-center-left'
    }, {
      action: 'set-alignment',
      label: 'Center',
      arguments: {
        x: VideoAlignmentType.Center,
        y: VideoAlignmentType.Center
      },
      internalOnly: true,
      actionId: 'set-alignment-center'
    }, {
      action: 'set-alignment',
      label: 'Center right',
      arguments: {
        x: VideoAlignmentType.Right,
        y: VideoAlignmentType.Center
      },
      internalOnly: true,
      actionId: 'set-alignment-center-right'
    }, {
      action: 'set-alignment',
      label: 'Bottom left',
      arguments: {
        x: VideoAlignmentType.Left,
        y: VideoAlignmentType.Bottom
      },
      internalOnly: true,
      actionId: 'set-alignment-bottom-left'
    }, {
      action: 'set-alignment',
      label: 'Bottom center',
      arguments: {
        x: VideoAlignmentType.Center,
        y: VideoAlignmentType.Bottom
      },
      internalOnly: true,
      actionId: 'set-alignment-bottom-center'
    }, {
      action: 'set-alignment',
      label: 'Bottom right',
      arguments: {
        x: VideoAlignmentType.Right,
        y: VideoAlignmentType.Bottom
      },
      internalOnly: true,
      actionId: 'set-alignment-bottom-right'
    }, {
      action: 'set-alignment',
      label: 'Default',
      arguments: {
        x: VideoAlignmentType.Default,
        y: VideoAlignmentType.Default
      }
    }],
    videoFit: [{
      action: 'set-ar-variant',
      label: 'Default',
      internalOnly: true,
      arguments: {
        variant: ArVariant.Default
      },
    }, {
      action: 'set-ar-variant',
      label: 'Fit video',
      internalOnly: true,
      arguments: {
        variant: ArVariant.FitVideo
      },
    }, {
      action: 'set-ar-variant',
      label: 'Fill frame',
      internalOnly: true,
      arguments: {
        variant: ArVariant.FillFrame
      }
    }, {
      action: 'set-ar-variant',
      label: 'Unconstrained',
      internalOnly: true,
      arguments: {
        variant: ArVariant.None
      }
    }, {
      action: 'cycle-ar-variant',
      label: 'Cycle video fit',
      internalOnly: true,
      arguments: {},
       shortcut: {
        key: 'c',
        code: 'KeyC',
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: true,
        onKeyUp: true,
        onKeyDown: false,
      },
    }],
    internal: [{
      action: 'set-ar-persistence',
      label: 'AR resets for every video',
      arguments: {
        arPersistence: CropModePersistence.Disabled
      }
    }, {
      action: 'set-ar-persistence',
      label: 'AR changes persist until changed or until next page reload',
      arguments: {
        arPersistence: CropModePersistence.UntilPageReload
      }
    }, {
      action: 'set-ar-persistence',
      label: 'AR changes persist until changed or until next browser restart',
      arguments: {
        arPersistence: CropModePersistence.CurrentSession
      }
    }, {
      action: 'set-ar-persistence',
      label: 'AR changes persist until changed',
      arguments: {
        arPersistence: CropModePersistence.Forever
      }
    }, {
      action: 'set-ar-persistence',
      label: 'Use default options',
      arguments: {
        arPersistence: CropModePersistence.Default
      }
    }]
  };

  return commands;
}

export default ExtensionConf;
