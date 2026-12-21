// How to use:
// version: {ExtensionConf object, but only properties that get overwritten}
import { ArConfirmationStrategy } from '@src/common/enums/ArConfirmationStrategy.enum';
import AspectRatioType from '@src/common/enums/AspectRatioType.enum';
import CropModePersistence from '@src/common/enums/CropModePersistence.enum';
import EmbeddedContentSettingsOverridePolicy from '@src/common/enums/EmbeddedContentSettingsOverridePolicy.enum';
import ExtensionMode from '@src/common/enums/ExtensionMode.enum';
import { InputHandlingMode } from '@src/common/enums/InputHandlingMode.enum';
import LegacyExtensionMode from '@src/common/enums/LegacyExtensionMode.enum';
import { PlayerDetectionMode } from '@src/common/enums/PlayerDetectionMode.enum';
import { SiteSupportLevel } from '@src/common/enums/SiteSupportLevel.enum';
import StretchType from '@src/common/enums/StretchType.enum';
import VideoAlignmentType from '@src/common/enums/VideoAlignmentType.enum';
import { ArVariant } from '@src/common/interfaces/ArInterface';
import SettingsInterface, { CommandInterface } from '@src/common/interfaces/SettingsInterface';
import { _cp } from '@src/common/utils/_cp';
import { generateCommands } from '@src/ext/conf/ExtensionConf';
import { AardPollingOptions } from '@src/ext/module/aard/enums/aard-polling-options.enum';
import { update } from 'lodash';

const ExtensionConfPatch = Object.freeze([
  {
    forVersion: '6.0.0',
    resetSettings: true,
    updateFn: (userOptions: any, defaultOptions, logger?) => {

    }
  },
  {
    forVersion: '6.2.4',
    updateFn: (userOptions: any, defaultOptions, logger?) => {
      for (const site in userOptions.sites) {
        (userOptions as any).sites[site].enableUI = {
          fullscreen: LegacyExtensionMode.Default,
          theater: LegacyExtensionMode.Default,
          normal: LegacyExtensionMode.Default,
        }
      }
      userOptions.sites['@global'].enableUI = {
        fullscreen:  userOptions.ui.inPlayer.enabled ? LegacyExtensionMode.Enabled : LegacyExtensionMode.Disabled,
        theater: LegacyExtensionMode.Enabled,
        normal: (userOptions.ui.inPlayer.enabled && !userOptions.ui.inPlayer.enabledFullscreenOnly) ? LegacyExtensionMode.Enabled : LegacyExtensionMode.Disabled
      }
      userOptions.sites['@empty'].enableUI = {
        fullscreen: LegacyExtensionMode.Default,
        theater: LegacyExtensionMode.Default,
        normal: LegacyExtensionMode.Default,
      }
    }
  }, {
    forVersion: '6.2.6',
    updateFn: (userOptions: any, defaultOptions, logger?) => {

      if (!userOptions.commands) {
        userOptions.commands = {
          zoom: [],
          crop: [],
          stretch: [],
          pan: [],
          internal: []
        };
      }

      userOptions.commands.zoom = [{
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
        label: 'Reset zoom',
        arguments: {
          zoom: 1,
        },
        internalOnly: true,
        actionId: 'set-zoom-reset'
      }];

      delete (userOptions as any).actions;

      userOptions.dev = {
        loadFromSnapshot: false
      };
      userOptions.ui.dev = {
        aardDebugOverlay: {
          showOnStartup: false,
          showDetectionDetails: true
        }
      }

      const newZoomActions = [{
        action: 'set-zoom',
        label: 'Reset zoom',
        shortcut: {
          key: 'r',
          code: 'KeyR',
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          shiftKey: true,
          onKeyUp: true,
          onKeyDown: false,
        },
        arguments: {
          zoom: 1
        },
        internalOnly: true,
        actionId: 'set-zoom-reset'
      }, {
        action: 'set-ar-zoom',
        label: 'Automatic',
        comment: 'Automatically detect aspect ratio and zoom accordingly',
        arguments: {
          type: AspectRatioType.Automatic
        },
        shortcut: {
          key: 'a',
          code: 'KeyA',
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          shiftKey: true,
          onKeyUp: true,
          onKeyDown: false,
        }
      }, {
        action: 'set-ar-zoom',
        label: 'Cycle',
        comment: 'Cycle through zoom options',
        arguments: {
          type: AspectRatioType.Cycle
        },
        shortcut: {
          key: 'c',
          code: 'KeyC',
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          shiftKey: true,
          onKeyUp: true,
          onKeyDown: false,
        }
      }, {
        action: 'set-ar-zoom',
        label: '21:9',
        comment: 'Zoom for 21:9 aspect ratio (1:2.39)',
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
          shiftKey: true,
          onKeyUp: false,
          onKeyDown: true,
        }
      }, {
        action: 'set-ar-zoom',
        label: '18:9',
        comment: 'Zoom for 18:9 aspect ratio (1:2)',
        arguments: {
          type: AspectRatioType.Fixed,
          ratio: 2
        },
        shortcut: {
          key: 's',
          code: 'KeyS',
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          shiftKey: true,
          onKeyUp: false,
          onKeyDown: true,
        }
      }, {
        action: 'set-ar-zoom',
        label: '32:9',
        comment: 'Zoom for 32:9 aspect ratio',
        arguments: {
          type: AspectRatioType.Fixed,
          ratio: 3.56
        },
      }];

      const compareShortcuts = (a: any, b: any) => {
        if (!a || !b) {
          return false;
        }

        return a.key === b.key && b.code === b.code && a.ctrlKey == b.ctrlKey && a.shiftKey == b.shiftKey && a.metaKey == a.metaKey && a.altKey == b.altKey;
      }

      const hasConflict = (shortcut: any) => {
        for (const ct in userOptions.commands) {
          for (const command of userOptions.commands[ct]) {
            if (compareShortcuts(shortcut, command.shortcut)) {
              return true;
            }
          }
        }

        return false;
      }

      for (const zoomAction of newZoomActions) {
        if (
          !userOptions.commands.zoom.find(
            x => x.action === zoomAction.action
              && x.arguments?.type === zoomAction.arguments?.type
              && x.arguments?.ratio === zoomAction.arguments?.ratio
          )
        ) {
          userOptions.commands.zoom.push({
            ...zoomAction,
            shortcut: hasConflict(zoomAction.shortcut) ? undefined : zoomAction.shortcut
          });
        }
      }
    }
  }, {
    forVersion: '6.3.92',
    updateFn: (userOptions: any) => {
      if (userOptions._skipV6Migration) { return; }
      // applyToEmbeddedContent is now an enum, and also no longer optional
      for (const site in userOptions.sites) {
        if (userOptions.sites[site].applyToEmbeddedContent === undefined) {
          userOptions.sites[site].applyToEmbeddedContent = EmbeddedContentSettingsOverridePolicy.UseAsDefault;
        } else {
          userOptions.sites[site].applyToEmbeddedContent = userOptions.sites[site].applyToEmbeddedContent ? EmbeddedContentSettingsOverridePolicy.Always : EmbeddedContentSettingsOverridePolicy.Never;
        }
      }
    }
  },
  {
    forVersion: '6.3.93',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface) => {
      (userOptions as any).arDetect.polling = defaultOptions.aard.polling;
      (userOptions as any).arDetect.subtitles = defaultOptions.aard.subtitles;
      (userOptions as any).arDetect.autoDisable = defaultOptions.aard.autoDisable;
    }
  },
  {
    forVersion: '6.3.98',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface) => {
      (userOptions as any).arDetect.letterboxOrientationScan = defaultOptions.aard.letterboxOrientationScan;
      // (userOptions as any).arDetect.edgeDetection = defaultOptions.aard.edgeDetection;
      (userOptions as any).arDetect.subtitles = defaultOptions.aard.subtitles;
    }
  },
  {
    forVersion: '6.3.98',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface) => {
      userOptions.aard = defaultOptions.aard;
      delete (userOptions as any).arDetect;
    }
  },
  {
    forVersion: '6.3.994',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface, logger?) => {
      const convertLegacyExtensionMode = (option: {normal: LegacyExtensionMode, theater: LegacyExtensionMode, fullscreen: LegacyExtensionMode}) => {
        if (typeof option === 'number') {
          logger.warn('updateFn', 'This option is not an object, which suggests it has already been converted. Skipping conversion. Raw value of option:', option);
          return option;
        }
        logger.log(
          'updateFn',
          `\nconverting option  ———  normal: ${LegacyExtensionMode[option.normal]}    theater: ${LegacyExtensionMode[option.normal]}    fs: ${LegacyExtensionMode[option.fullscreen]}`, '\nraw obj:', option
        );
        if (option.normal === LegacyExtensionMode.Enabled) {
          return ExtensionMode.All;
        }
        if (option.theater === LegacyExtensionMode.Enabled) {
          return ExtensionMode.Theater;
        }
        if (option.fullscreen === LegacyExtensionMode.Enabled) {
          return ExtensionMode.FullScreen;
        }
        if (option.fullscreen === LegacyExtensionMode.Disabled) {
          return ExtensionMode.Disabled;
        }
        return ExtensionMode.Default;
      }

      for (const key in userOptions.sites) {
        logger.log('updateFn', '\n\n     ... migrating default enable-state for site', key);
        userOptions.sites[key].enable = convertLegacyExtensionMode(userOptions.sites[key].enable as any);
        userOptions.sites[key].enableAard = convertLegacyExtensionMode(userOptions.sites[key].enableAard as any);

        if (key === '@global') {
          userOptions.sites['@global'].enableKeyboard = userOptions.kbm.enabled && userOptions.kbm.keyboardEnabled ? InputHandlingMode.Enabled : InputHandlingMode.Disabled;
        } else {
          userOptions.sites[key].enableKeyboard = InputHandlingMode.Default;
        }

        userOptions.sites[key].enableUI = convertLegacyExtensionMode(
          userOptions.sites[key].enableUI ?? (key === '@global' ? ExtensionMode.FullScreen : ExtensionMode.Default) as any
        );

        logger.log('updateFn', 'migrated site', key, userOptions.sites[key]);
      }
    }
  },
  {
    forVersion: '6.3.995',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface, logger?) => {
      if (!userOptions.ui) {
        userOptions.ui = defaultOptions.ui
      };
    }
  }, {
    forVersion: '6.3.996',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface, logger?) => {
      for (const site in userOptions.sites) {
        const siteData = userOptions.sites[site];
        logger.log('updateFn', 'migrating settings for', site, '  — persistCSA?', siteData.persistCSA, 'typeof persistCSA?', typeof siteData.persistCSA, 'does domconfig exist?', siteData.DOMConfig);

        if (typeof siteData.persistCSA !== 'number') {
          userOptions.sites[site].persistCSA = CropModePersistence.Default;
        } else {
          userOptions.sites[site].persistCSA = userOptions.sites[site].persistCSA ?? CropModePersistence.Default;
        }

        if (userOptions.sites[site].type as any === 'user-added' || userOptions.sites[site].type === 'user-defined') {
          userOptions.sites[site].type = SiteSupportLevel.UserDefined;
        }
        if (userOptions.sites[site].type as any === 'no-support') {
          userOptions.sites[site].type = SiteSupportLevel.Unknown;
        }
        if (userOptions.sites[site].defaultType as any === 'user-added' || userOptions.sites[site].defaultType === 'user-defined') {
          userOptions.sites[site].type = SiteSupportLevel.UserDefined;
        }
        if (userOptions.sites[site].defaultType as any === 'no-support') {
          userOptions.sites[site].defaultType = SiteSupportLevel.Unknown;
        }

        if (siteData.activeDOMConfig?.startsWith('community') || siteData.activeDOMConfig === 'official' || siteData.activeDOMConfig === 'empty' || siteData.activeDOMConfig === 'auto') {
          siteData.activeDOMConfig = `@${siteData.activeDOMConfig}`;
        }

        for (const domConf in siteData.DOMConfig) {
          logger.log('updateFn', "Updating domconf", domConf);
          const oldConf = userOptions.sites[site].DOMConfig[domConf] as any;
          logger.log('updateFn', "——— oldConf:", oldConf);

          const newConf: any = {
            type: oldConf.type ?? userOptions.sites[site].type,
            elements: {}
          };

          if (newConf.type === 'user-added' || newConf.type === 'user-defined') {
            newConf.type = SiteSupportLevel.UserDefined;
          }
          if (newConf.type === 'no-support') {
            newConf.type = SiteSupportLevel.Unknown;
          }

          if (oldConf.elements?.player) {
            newConf.elements['player'] = {
              detectionMode: oldConf?.elements?.player?.manual ? (
                oldConf?.elements?.player?.querySelectors.trim() ? PlayerDetectionMode.QuerySelectors : PlayerDetectionMode.AncestorIndex
              ) : PlayerDetectionMode.Auto,
              allowAutoFallback: true,
              ancestorIndex: oldConf?.elements?.player?.parentIndex,
              querySelectors: oldConf?.elements?.player?.querySelectors,
            }
          } else {
            newConf.elements['player'] = {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
            }
          }
          if (oldConf.customCss) {
            newConf.customCss = oldConf.customCss;
          }

          if (oldConf.elements?.video) {
            newConf.elements['video'] = {
              type: oldConf.type ?? siteData.type,
              elements: {
                video: {
                  playerDetectionMode: oldConf?.elements?.video?.manual ? PlayerDetectionMode.QuerySelectors : PlayerDetectionMode.Auto,
                  allowAutoFallback: true,
                  querySelectors: oldConf?.elements?.video?.querySelectors,
                  customCSS: oldConf?.elements?.video?.customCss,
                }
              }
            }
          }


          // migrate names — official and community options get @ at the start
          let domConfName = domConf;
          if (domConfName.startsWith('community') || domConfName === 'official' || domConfName === 'empty' || domConfName === 'auto') {
            domConfName = `@${domConfName}`;
          }

          if (domConfName !== domConf) {
            logger.warn(`updateFn`, '\n\nnaming for default domConf has changed. Old:', domConf, 'new:', domConfName);
            delete userOptions.sites[site].DOMConfig[domConf];
          }

          userOptions.sites[site].DOMConfig[domConfName] = newConf;
        }
      }

      // set new defaults for global and empty:
      userOptions.sites['@global'].DOMConfig = {
        '@auto': {
          type: SiteSupportLevel.Unknown,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
            },
            video: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
            }
          }
        }
      }
      userOptions.sites['@global'].activeDOMConfig = '@auto';
      userOptions.sites['@empty'].DOMConfig = {
        '@empty': {
          type: SiteSupportLevel.UserDefined,
          elements: {
            player: {
              detectionMode: PlayerDetectionMode.Auto,
              allowAutoFallback: true,
            },
          },
        }
      };
      userOptions.sites['@empty'].activeDOMConfig = '@empty';

      logger.log('updateFn', 'Migration complete. New site settings:', userOptions.sites);
    }
  }, {
    forVersion: '6.3.997',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface, logger?) => {
      // default zoom key combinations that involved the 'shift' key should have
      // shortcut.key in uppercase, but they didn't.
      for (const command of userOptions.commands?.zoom) {
        if (command.shortcut) {
          if (command.shortcut.shiftKey) {
            if (command.shortcut.key.toUpperCase() === command.shortcut.code.charAt(3)) {
              command.shortcut.key = command.shortcut.key.toUpperCase();
            }
          }
        }
      }
    }
  }, {
    forVersion: '6.3.998',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface, logger?) => {
      if (!userOptions.sites["www.amazon.com"]) {
        userOptions.sites["www.amazon.com"] = _cp(defaultOptions.sites["www.amazon.com"] );
      }

      if (userOptions.commands?.zoom) {
        // this _shouldn't_ happen unless user does something very wrong
        // however, some users are very good at doing things that are very wrong so let's guard against it
        if (! userOptions.commands.zoom.find(x => x.arguments.type === AspectRatioType.Cover)) {
          const firstFixed = userOptions.commands?.zoom.findIndex(x => x.arguments.type === AspectRatioType.Fixed);
          const fitWidthCommand = (userOptions.commands?.crop ?? userOptions.commands?.zoom)?.find(x => x.arguments.type === AspectRatioType.FitWidth);

          const coverCmd = {
            action: 'set-ar-zoom',
            label: 'Cover',
            comment: 'Covers the entire screen, cropping as much as needed',
            arguments: {
              type: AspectRatioType.Cover
            },
            shortcut: fitWidthCommand?.shortcut ?? {
              key: 'w',
              code: 'KeyW',
              ctrlKey: false,
              metaKey: false,
              altKey: false,
              shiftKey: false,
              onKeyUp: true,
              onKeyDown: false,
            }
          }

          if (firstFixed === -1) {
            userOptions.commands.zoom.push(coverCmd);
          } else {
            userOptions.commands.zoom.splice(firstFixed, 0, coverCmd);
          }
        }
      }

      // remove fit width and fit height, because they're obsolete
      if (userOptions.commands?.crop) {
        userOptions.commands.crop = userOptions.commands.crop.filter(x => x.arguments.type !== AspectRatioType.FitWidth && x.arguments.type !== AspectRatioType.FitHeight);
      }
      if (userOptions.commands?.zoom) {
        userOptions.commands.zoom = userOptions.commands.zoom.filter(x => x.arguments.type !== AspectRatioType.FitWidth && x.arguments.type !== AspectRatioType.FitHeight);
      }
    }
  }, {
    forVersion: '6.3.9993',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface, logger?) => {
      userOptions.mouseOptions = {
        shiftPan: true,
        ctrlPan: false,
        shiftZoom: false,
        invertPan: false,
        invertZoom: false,
        zoomSensitivity: 1,
      }

      // aard was barely configurable in 6.x
      userOptions.aard = defaultOptions.aard;

      userOptions.commands?.crop?.push({
        action: 'set-ar-zoom',
        label: '1.85:1',
        comment: 'Crop for 1.85:1 aspect ratio (1:1.85)',
        arguments: {
          type: AspectRatioType.Fixed,
          ratio: 1.85,
          variant: ArVariant.FitVideo
        },
      });
      userOptions.commands?.zoom?.push({
        action: 'set-ar-zoom',
        label: '1.85:1',
        comment: 'Crop for 1.85:1 aspect ratio (1:1.85)',
        arguments: {
          type: AspectRatioType.Fixed,
          ratio: 1.85,
          variant: ArVariant.FillFrame
        },
      });

      userOptions.ui.inPlayer = {
        ...defaultOptions.ui.inPlayer,
        ...userOptions.ui.inPlayer,
      };

      // if youtube is enabled, we make that the default
      // this is done because setting extension globally off would also set aard to globally off, even tho that maybe shouldn't have happened
      if (
        userOptions.sites['@global'].enableAard === ExtensionMode.Disabled
        && userOptions.sites['www.youtube.com'].enableAard !== ExtensionMode.Default
      ) {
        userOptions.sites['@global'].enableAard = userOptions.sites['www.youtube.com'].enableAard;
      }

      if (
        userOptions.sites['@global'].enableUI === ExtensionMode.Disabled
        && userOptions.sites['www.youtube.com'].enableUI !== ExtensionMode.Default
      ) {
        userOptions.sites['@global'].enableUI = userOptions.sites['www.youtube.com'].enableUI;
      }

      if (!userOptions.ui.inPlayer.activateWithCtrl) {
        userOptions.ui.inPlayer.activateWithCtrl = false;
      }
    }
  },
  {
    forVersion: '7.0.9002',
    updateFn: (userOptions: SettingsInterface, defaultOptions: SettingsInterface, logger?) => {
      // crop options previously did not have ArVariant specified. This is changing.
      for (const c of userOptions.commands?.crop ?? []) {
        if (c.arguments && !c.arguments?.variant) {
          c.arguments.variant = ArVariant.FitVideo;
        }
      }

      const defaultDefaults = {
        crop: {type: AspectRatioType.Default},
        cropFit: ArVariant.Default,
        cropFitAard: ArVariant.Default,
        stretch: {type: StretchType.Default},
        alignment: {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default}
      };

      // Site defaults are no longer optional, so ensure site defaults are always defined.
      // We know that '@global' always contains all the optional options, because it has to.
      for (const site in userOptions.sites) {
        if (site === '@global') {
          userOptions.sites['@global'].defaults!.cropFit = ArVariant.FitVideo;
          userOptions.sites['@global'].defaults!.cropFitAard = ArVariant.FitVideo;
          continue;
        }

        if (!userOptions.sites[site].defaults) {
          userOptions.sites[site].defaults = {...defaultDefaults};
        } else {
          userOptions.sites[site].defaults = {
            ...defaultDefaults,
            ...userOptions.sites[site].defaults
          };
        }
      }

      userOptions.crop = {currentVariant: ArVariant.FitVideo};

      const previousCommands = userOptions.commands;
      userOptions.commands = generateCommands();

      // shorten labels for 'zoom' commands:
      for (const cmd of userOptions.commands.zoom ?? []) {
        if (cmd.label) {
          cmd.label = cmd.label.replace('Zoom ', '');
          cmd.label = cmd.label.replace('Reset zoom', 'Reset');
        }
      }

      // shorten labels for 'stretch' commands:
      for (const cmd of userOptions.commands.stretch ?? []) {
        if (cmd.label) {
          cmd.label = cmd.label.replaceAll(' stretch ', '');
          cmd.label = cmd.label.replaceAll('Don\'t', 'None');
          cmd.label = cmd.label.replaceAll('Stretch t', 'T');
        }
      }

      const compareShortcuts = (a: any, b: any) => {
        if (!a || !b) {
          return false;
        }

        return a.key === b.key
          && a.code === b.code
          && a.ctrlKey == b.ctrlKey
          && a.shiftKey == b.shiftKey
          && a.metaKey == b.metaKey
          && a.altKey == b.altKey;
      }

      const unbindConflictedShortcut = (commands: any, shortcut: any) => {
        for (const ct in commands) {
          const matchingNewCommand = commands[ct].find(x => compareShortcuts(x.shortcut, shortcut));
          if (matchingNewCommand) {
            console.log('Unbinding conflicted shortcut for', JSON.parse(JSON.stringify(matchingNewCommand)));
            delete matchingNewCommand.shortcut;
            break;
          }
        }
      }

      // move shortcuts for former 'crop' commands
      for (const cmd of previousCommands?.crop ?? []) {
        const matchingNewCommands = userOptions.commands.crop!.filter(
          (c: CommandInterface) =>
            c.arguments?.type === cmd.arguments?.type &&
            c.arguments?.ratio === cmd.arguments?.ratio
        );

        // if matchingNewCommands is empty, we're looking at user added command.
        if (matchingNewCommands.length === 0) {
          if (cmd.shortcut) {
            unbindConflictedShortcut(userOptions.commands, cmd.shortcut);
          }

          userOptions.commands.crop?.push({...cmd});
          if (cmd.arguments?.type === AspectRatioType.Fixed) {
            const cmdBase = JSON.parse(JSON.stringify(cmd));
            delete cmdBase.shortcut;

            userOptions.commands.crop?.push({...cmdBase, arguments: {...cmdBase.arguments, variant: ArVariant.FitVideo}});
            userOptions.commands.crop?.push({...cmdBase, arguments: {...cmdBase.arguments, variant: ArVariant.FillFrame}});
            userOptions.commands.crop?.push({...cmdBase, arguments: {...cmdBase.arguments, variant: ArVariant.None}});
          }
        } else if (cmd.shortcut) {
          // remove any existing shortcuts
          unbindConflictedShortcut(userOptions.commands, cmd.shortcut);

          // plop existing shortcut onto the matching new command
          const matchingNewCommand = userOptions.commands.crop!.find(
            (c: CommandInterface) =>
              c.arguments?.type === cmd.arguments?.type &&
              c.arguments?.ratio === cmd.arguments?.ratio &&
              c.arguments?.variant === undefined
          );

          if (matchingNewCommand) {
            matchingNewCommand.shortcut = cmd.shortcut;
          }
        }
      }

      // first, move set-ar-zoom to set-ar with ArVariant.FillFrame
      // but only for set-ar-zoom commands without equivalent
      const setArZoomCommands = previousCommands?.zoom?.filter(x => x.action === 'set-ar-zoom') ?? [];
      for (const cmd of setArZoomCommands) {
        if (cmd.shortcut) {
          unbindConflictedShortcut(userOptions.commands, cmd.shortcut);
        }

        // special case!
        if (cmd.arguments?.type === AspectRatioType.Cover) {
          const matchingNewCommand = userOptions.commands.crop!.find(
            (c: CommandInterface) =>
              c.arguments?.type === AspectRatioType.Cover
          );
          console.warn('matched cover command!', matchingNewCommand);
          if (matchingNewCommand) {
            matchingNewCommand.shortcut = cmd.shortcut;
          }
          continue;
        }

        const matchingNewCommand = userOptions.commands.crop!.find(
          (c: CommandInterface) =>
            c.arguments?.type === cmd.arguments?.type &&
            c.arguments?.ratio === cmd.arguments?.ratio &&
            c.arguments?.variant === ArVariant.FillFrame
        );

        console.log('Matching new command for', cmd, 'is:', matchingNewCommand);

        if (! matchingNewCommand) {
          const cmdBase = JSON.parse(JSON.stringify(cmd));
          delete cmdBase.shortcut;
          delete cmdBase.arguments?.variant;
          userOptions.commands.crop?.push(cmdBase);
          userOptions.commands.crop?.push({...cmdBase, arguments: {...cmdBase.arguments, variant: ArVariant.FitVideo}});
          userOptions.commands.crop?.push({...cmdBase, shortcut: cmd.shortcut, arguments: {...cmdBase.arguments, variant: ArVariant.FillFrame}});
          userOptions.commands.crop?.push({...cmdBase, arguments: {...cmdBase.arguments, variant: ArVariant.None}});
        } else {
          matchingNewCommand.shortcut = cmd.shortcut;
        }
      }

      // handle remaining zoom commands
      const otherZoomCommands = previousCommands?.zoom?.filter(x => x.action !== 'set-ar-zoom') ?? [];

      for (const cmd of otherZoomCommands) {
        // special case: if set-zoom, zoom: 1 has default shift-R shortcut, we just drop the shift.
        if (
          cmd.action === 'set-zoom'
          && cmd.arguments?.zoom === 1
          && cmd.shortcut
          && compareShortcuts(
            cmd.shortcut,
            {                 // default shortcut in previous version
              "key": "r",
              code: "KeyR",
              ctrlKey: false,
              metaKey: false,
              altKey: false,
              shiftKey: true,
              onKeyUp: true,
              onKeyDown: false,
            }
          )
        ) {
          const matchingNewCmd = userOptions.commands.zoom?.find(
            x => x.action === 'set-zoom' && x.arguments?.zoom === 1
          );
          if (matchingNewCmd?.shortcut) {
            matchingNewCmd.shortcut.shiftKey = false
          }
          continue;
        }

        if (cmd.shortcut) {
          unbindConflictedShortcut(userOptions.commands, cmd.shortcut);

          const matchingNewCmd = userOptions.commands.zoom?.find(
            x => x.action === cmd.action && JSON.stringify(x.arguments) === JSON.stringify(cmd.arguments)
          );
          if (matchingNewCmd) {
            matchingNewCmd.shortcut = cmd.shortcut;
          } else {
            userOptions.commands.zoom?.push(cmd);
          }
        }
      }


      // move other shortcuts
      for (const ct in previousCommands) {
        if (ct === 'crop' || ct === 'zoom') {
          continue; // those were already handled
        }
        for (const cmd of previousCommands[ct]) {
          if (cmd.shortcut) {
            unbindConflictedShortcut(userOptions.commands, cmd.shortcut);

            const matchingNewCmd = userOptions.commands[ct]?.find(
              x => JSON.stringify(x.arguments) === JSON.stringify(cmd.arguments)
            );
            if (matchingNewCmd) {
              matchingNewCmd.shortcut = cmd.shortcut;
            } else {
              userOptions.commands[ct]?.push(cmd);
            }
          }
        }
      }
    }
  }, {
    forVersion: '7.1.1',
    updateFn: (userOptions: any, defaultOptions, logger?) => {

      // rename alignment commands (drop 'set alignment: ' prefix + capitalize first letter)
      for (const cmd of userOptions.commands.pan) {
        if (cmd.label.trim().startsWith('Set alignment:')) {
          cmd.label = cmd.label.replace('Set alignment:', '').trim();
          cmd.label = cmd.label[0].toUpperCase() + cmd.label.slice(1);
        }
      }
    },
  }, {
    forVersion: '7.1.3',
    updateFn: (userOptions: any, defaultOptions, logger?) => {
      let hasShiftCConflict = false;

      // add video fit commands
      const compareShortcuts = (a: any, b: any) => {
        if (!a || !b) {
          return false;
        }

        return a.key === b.key
          && a.code === b.code
          && a.ctrlKey == b.ctrlKey
          && a.shiftKey == b.shiftKey
          && a.metaKey == b.metaKey
          && a.altKey == b.altKey;
      }

      for (const ct in userOptions.commands) {
        for (const cmd of userOptions.commands[ct]) {
          if (cmd.shortcut && compareShortcuts(cmd.shortcut, {key: 'c', code: 'KeyC', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true})) {
            hasShiftCConflict = true;
          }
        }
      }

      if (!userOptions.commands.videoFit?.length) {
        const clonedVideoFit = JSON.parse(JSON.stringify(defaultOptions.commands.videoFit));
        if (hasShiftCConflict) {
          clonedVideoFit.find(x => x.action === 'cycle-ar-variant').shortcut = undefined;
        }

        userOptions.commands.videoFit = clonedVideoFit;
      }

      for (const ct of userOptions.commands) {
        for (const cmd of userOptions.commands[ct]) {
          if (cmd.label === 'Reset') {
            cmd.label = 'Initial'
          }
        }
      }
    }
  }, {
    forVersion: '7.1.4',
    updateFn: (userOptions: SettingsInterface, defaultOptions, logger?) => {
      userOptions.aard.limits = defaultOptions.aard.limits;
      userOptions.aard.scan = defaultOptions.aard.scan;
      delete userOptions.mitigations;
    }
  }, {
    forVersion: '7.1.5',
    updateFn: (userOptions: SettingsInterface, defaultOptions, logger?) => {
      userOptions.aard.allowedArVariance = defaultOptions.aard.allowedArVariance;
      userOptions.aard.transitions = defaultOptions.aard.transitions;
      userOptions.ui.general = defaultOptions.ui.general;
    }
  }, {
    forVersion: '7.2.1',
    updateFn: (userOptions: SettingsInterface, defaultOptions, logger?) => {
      userOptions.aard.transitions = defaultOptions.aard.transitions;
      userOptions.aard.limits.maxLetterboxOffset = defaultOptions.aard.limits.maxLetterboxOffset;

      delete (userOptions.aard.letterboxOrientationScan as any).maxLetterboxOffset;
      delete (userOptions.aard as any).allowedArVariance

      // StableDelta was removed as a valid confirmation strategy. While confirmation strategy settings have never been
      // exposed to users, we'll check just in case
      if (userOptions.aard.stability.confirmationStrategy as number === 3) {
        userOptions.aard.stability.confirmationStrategy = ArConfirmationStrategy.ConsecutiveScans;
      }
    }
  }, {
    forVersion: '7.2.3.4',
    updateFn: (userOptions: SettingsInterface, defaultOptions, logger?) => {
      try {
        userOptions.sites['@empty'] = defaultOptions.sites['@empty'];

        console.log('——— migrating sites:')

        for (const sid in userOptions.sites) {
          const site = userOptions.sites[sid];

          if (sid.startsWith('@')) {
            continue;
          }
          if (!site.DOMConfig) {
            site.DOMConfig = _cp((defaultOptions.sites['@empty'].DOMConfig!));
            site.activeDOMConfig = '@auto';
            continue;
          }

          for (const configName in site.DOMConfig) {
            if (!site.DOMConfig[configName].elements) {
              site.DOMConfig[configName].elements = _cp(defaultOptions.sites['@empty'].DOMConfig![configName].elements);
              continue;
            }
            if (!site.DOMConfig[configName].elements.player) {
              site.DOMConfig[configName].elements.player = _cp(defaultOptions.sites['@empty'].DOMConfig![configName].elements.player);
              continue;
            }
          }
        }

        console.log('——— fixing 18:9 crop')

        for (const ratio of userOptions.commands?.crop ?? [] as CommandInterface[]) {
          // should be illegal btw
          if (!ratio.arguments) {
            continue;
          }
          if (ratio.label === '18:9' && ratio.arguments.ratio !== 2) {
            ratio.arguments.ratio = 2;
          }
        }

        console.log('——— migrating mouse options');

        const compileActivation = (shift, ctrl) => {
          let activation = [];

          if (shift) {
            activation.push('shiftKey');
          }
          if (ctrl) {
            activation.push('ctrlKey');
          }
          return activation;
        }

        const computeActivation = (shift, ctrl) => {
          return `${shift ? 's' : ''}${ctrl ? 'c' : ''}`;
        }

        userOptions.mouseOptions.panning = {
          activation: compileActivation(userOptions.mouseOptions.shiftPan, userOptions.mouseOptions.ctrlPan),
          invertDirection: userOptions.mouseOptions.invertPan
        };
        delete userOptions.mouseOptions.shiftPan;
        delete userOptions.mouseOptions.ctrlPan;
        delete userOptions.mouseOptions.invertPan;

        userOptions.mouseOptions.alignment = {
          activation: ['shiftKey', 'altKey'],
          computedActivation: 'sa',
          showOverlay: true
        };

        userOptions.mouseOptions.zoom = {
          activation: compileActivation(userOptions.mouseOptions.shiftZoom, false),
          computedActivation: computeActivation(userOptions.mouseOptions.shiftZoom, false),
          invertDirection: userOptions.mouseOptions.invertZoom,
          sensitivity: userOptions.mouseOptions.zoomSensitivity
        };

        userOptions.ui.inPlayer.activateWithKey = userOptions.ui.inPlayer.activateWithCtrl ? ['ctrlKey'] : [];
        userOptions.ui.inPlayer.computedActivateWithKey = userOptions.ui.inPlayer.activateWithCtrl ? 'c' : '';

        delete userOptions.ui.inPlayer.activateWithCtrl;
      } catch (e) {
        console.error('Error while migrating extension configuration:', e);
      }
    }
  }, {
    forVersion: '7.2.3.5',
    updateFn: (userOptions, defaultOptions, logger) => {
      for (const cmd of userOptions.commands?.crop ?? [] as CommandInterface[]) {
        if (cmd.arguments.type === AspectRatioType.Reset && cmd.label === 'Initial') {
          cmd.label = 'Fit video (initial)';
        }
        if (cmd.arguments.type === AspectRatioType.Cover && cmd.label === 'Cover') {
          cmd.label = 'Fill frame';
        }
      }


    }
  }
]);


export default ExtensionConfPatch;
