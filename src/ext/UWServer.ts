import EventBus from '@src/ext/module/EventBus';
import Settings from '@src/ext/module/settings/Settings';
import { ComponentLogger } from '@src/ext/module/logging/ComponentLogger';
import { BLANK_LOGGER_CONFIG, LogAggregator } from '@src/ext/module/logging/LogAggregator';
import CommsServer from '@src/ext/module/comms/CommsServer';
import BrowserDetect from '@src/ext/conf/BrowserDetect';
import { HostInfo } from '@src/common/interfaces/HostData.interface';
import { ExtensionEnvironment } from '@src/common/interfaces/SettingsInterface';
import { CommsOrigin } from '@src/ext/module/comms/comms-origin.enum';
import { EventBusContext } from '@src/common/interfaces/EventBusMessage.interface';


const BASE_LOGGING_STYLES = {
  'log': 'background-color: #243; color: #4a8',
}

export default class UWServer {
  settings: Settings;
  logger: ComponentLogger;
  logAggregator: LogAggregator;
  comms: CommsServer;
  eventBus: EventBus;
  ready: Promise<void>;

  ports: any[] = [];
  hasVideos: boolean;
  currentSite: string = '';
  videoTabs: any = {};
  currentTabId: number = 0;

  selectedSubitem: any = {
    'siteSettings': undefined,
    'videoSettings': undefined,
  }

  eventBusCommands = {
    'popup-set-selected-tab': {
      function: (message) => this.setSelectedTab(message.selectedMenu, message.selectedSubitem)
    },
    'has-video': {
      function: (message, context) => this.registerVideo(context.comms.sender)
    },
    'noVideo' : {
      function: (message, context) => this.unregisterVideo(context.comms.sender)
    },
    'inject-css': {
      function: (message, context) => this.enqueueCssOperation(context.comms.sender, () => this.injectCss(message.cssString, context.comms.sender))
    },
    'eject-css': {
      function: (message, context) => this.enqueueCssOperation(context.comms.sender, () => this.removeCss(message.cssString, context.comms.sender))
    },
    'replace-css': {
      function: (message, context) => this.replaceCss(message.oldCssString, message.newCssString, context.comms.sender)
    },
    'get-current-site': {
      function: (message, context) => this.getCurrentSite(context)
    }
  };

  private gcTimeout: any;
  uiLoggerInitialized: boolean = false;


  //#region getters
  get activeTab() {
    return chrome.tabs.query({currentWindow: true, active: true});
  }
  //#endregion

  constructor() {
    this.ready = this.setup();
  }

  async setup() {
    try {
      // logger is the first thing that goes up
      const loggingOptions = BLANK_LOGGER_CONFIG;

      this.logAggregator = new LogAggregator('🔶bg-script🔶');
      this.logger = new ComponentLogger(this.logAggregator, 'UwServer', {styles: BASE_LOGGING_STYLES});
      this.settings = new Settings({logAggregator: this.logAggregator});
      this.eventBus = new EventBus({isUWServer: true, commsOrigin: CommsOrigin.Server});
      this.eventBus.subscribeMulti(this.eventBusCommands, this);
      this.comms = new CommsServer(this);
      this.eventBus.setComms(this.comms);
      chrome.tabs.onActivated.addListener((activeInfo) => {
        void this.ready.then(() => this.onTabSwitched(activeInfo));
      });

      await this.logAggregator.init(loggingOptions);
      await this.settings.init();
    } catch (e) {
      console.error(`Ultrawidify [server]: failed to start. Reason:`, e);
    }
  }



  async _promisifyTabsGet(browserObj, tabId){
    return new Promise( (resolve, reject) => {
      browserObj.tabs.get(tabId, (tab) => resolve(tab));
    });
  }

  //#region CSS management

  async injectCss(css, sender) {
    if (!sender?.tab?.id) {
      // console.warn('invalid injectCss received!');
      return;
    }

    this.logger.info('injectCss', 'Trying to inject CSS into tab', sender.tab.id, ', frameId:', sender.frameId, 'css:\n', css)
    if (!css) {
      return;
    }
    try {
      await chrome.scripting.insertCSS({
        target: {
          tabId: sender.tab.id,
          frameIds: [
            sender.frameId
          ]
        },
        css,
        origin: "USER"
      });
    } catch (e) {
      this.logger.error('injectCss', 'Error while injecting css:', {error: e, css, sender});
    }
  }
  async removeCss(css, sender) {
    if (!sender?.tab) {
      // console.warn('invalid removeCss received!');
      return;
    }

    try {
      await chrome.scripting.removeCSS({
        target: {
          tabId: sender.tab.id,
          frameIds: [
            sender.frameId
          ]
        },
        css,
        origin: "USER"
      });
    } catch (e) {
      this.logger.error('injectCss', 'Error while removing css:', {error: e, css, sender});
    }
  }
  async replaceCss(oldCss, newCss, sender) {
    if (!sender?.tab) {
      // console.warn('invalid replaceCss received!');
      return;
    }
    if (oldCss !== newCss) {
      // inject and remove CSS ops need to happen in order, so calling inject/remove CSS directly
      // without this wrapper introduced flicker
      await this.enqueueCssOperation(sender, async () => {
        await this.injectCss(newCss, sender);
        await this.removeCss(oldCss, sender);
      });
    }
  }

  private cssQueues = new Map<string, Promise<void>>();

  /**
   * Runs css operations one at a time for each tab/frame, in the order they were requested.
   */
  private enqueueCssOperation(sender, operation: () => Promise<void>): Promise<void> {
    const key = `${sender.tab?.id}:${sender.frameId}`;
    const previous = this.cssQueues.get(key) ?? Promise.resolve();
    const next = previous.then(operation).catch(() => {});
    this.cssQueues.set(key, next);
    next.then(() => {
      if (this.cssQueues.get(key) === next) {
        this.cssQueues.delete(key);
      }
    });
    return next;
  }
  //#endregion

  extractHostname(url){
    var hostname;

    if (!url) {
      return "<no url>";
    }

    // extract hostname
    if (url.indexOf("://") > -1) {    //find & remove protocol (http, ftp, etc.) and get hostname
      hostname = url.split('/')[2];
    }
    else {
      hostname = url.split('/')[0];
    }

    hostname = hostname.split(':')[0];   //find & remove port number
    hostname = hostname.split('?')[0];   //find & remove "?"

    return hostname;
  }

  async onTabSwitched(activeInfo){
    this.hasVideos = false;

    try {
      this.currentTabId = activeInfo.tabId;   // just for readability

      let tab;
      if (BrowserDetect.firefox) {
        tab = await chrome.tabs.get(this.currentTabId);
      } else if (BrowserDetect.anyChromium) {
        tab = await this._promisifyTabsGet(chrome, this.currentTabId);
      }

      this.currentSite = this.extractHostname(tab.url);
      this.logger.info('onTabSwitched', 'user switched tab. New site:', this.currentSite);
    } catch(e) {
      this.logger.info('onTabSwitched', 'there was a problem getting current site:', e)
    }

    this.selectedSubitem = {
      'siteSettings': undefined,
      'videoSettings': undefined,
    }

    //TODO: change extension icon based on whether there's any videos on current page
  }

  registerVideo(sender) {
    if (!sender?.tab?.url) {
      // console.warn('invalid registerVideo received!');
      return;
    }
    this.logger.info('registerVideo', 'Registering video.\nsender:', sender);

    const tabHostname = this.extractHostname(sender.tab.url);
    const frameHostname = this.extractHostname(sender.url);

    // check for orphaned/outdated values and remove them if necessary
    if (this.videoTabs[sender.tab.id]?.host != tabHostname) {
      delete this.videoTabs[sender.tab.id]
    } else if(this.videoTabs[sender.tab.id]?.frames[sender.frameId]?.host != frameHostname) {
      delete this.videoTabs[sender.tab.id].frames[sender.frameId];
    }

    if (this.videoTabs[sender.tab.id]) {
      this.videoTabs[sender.tab.id].frames[sender.frameId] = {
        id: sender.frameId,
        host: frameHostname,
        url: sender.url,
        registerTime: Date.now(),
      }
    } else {
      this.videoTabs[sender.tab.id] = {
        id: sender.tab.id,
        host: tabHostname,
        url: sender.tab.url,
        frames: {}
      };
      this.videoTabs[sender.tab.id].frames[sender.frameId] = {
        id: sender.frameId,
        host: frameHostname,
        url: sender.url,
        registerTime: Date.now(),
      }
    }

    this.logger.info('registerVideo', 'Video registered. current videoTabs:', this.videoTabs);
  }

  unregisterVideo(sender) {
    if (!sender?.tab) {
      // console.warn('invalid unregisterVideo received!');
      return;
    }

    this.logger.info('unregisterVideo', 'Unregistering video.\nsender:', sender);
    if (this.videoTabs[sender.tab.id]) {
      // Only forget the frame that reported "no video". The old logic wiped the entire tab whenever it had
      // one registered frame left — no matter which frame sent noVideo. A top frame without a video would
      // therefore keep erasing the registration of an embedded frame that does have one (which then re-registered
      // on its next rescan), making embedded-content info flicker on and off in the popup.
      delete this.videoTabs[sender.tab.id].frames[sender.frameId];

      if (Object.keys(this.videoTabs[sender.tab.id].frames).length === 0) {
        delete this.videoTabs[sender.tab.id];
      }
    }
    this.logger.info('unregisterVideo', 'Video has been unregistered. Current videoTabs:', this.videoTabs);
  }

  setSelectedTab(menu, subitem) {
    this.logger.info('setSelectedTab', 'saving selected tab for', menu, ':', subitem);
    this.selectedSubitem[menu] = subitem;
  }

  async getCurrentSite(context: EventBusContext = {}) {
    const activeTab = await this.getCurrentTab();
    const requestingTabId = context.comms?.sourceFrame?.tabId ?? context.comms?.sender?.tab?.id;
    const requestCameFromPopup = context.origin === CommsOrigin.Popup;

    if (
      activeTab?.id === undefined
      || (requestingTabId !== undefined && requestingTabId !== activeTab.id)
    ) {
      this.logger.info('getCurrentSite', 'Ignoring request from a tab that is not currently active.', {
        requestingTabId,
        activeTabId: activeTab?.id
      });
      return;
    }

    const tabHostname = this.extractHostname(activeTab.url);
    const site = await this.getVideoTab(activeTab);

    // Don't propagate 'INVALID SITE' to the popup.
    if (site.host === 'INVALID SITE') {
      this.logger.info('getCurrentSite', 'Host is not valid — no info for current tab.');
      return;
    }

    this.logger.info('getCurrentSite', 'Returning data:', {site, tabHostname});

    // The active tab may have changed while the site data was being assembled.
    if ((await this.getCurrentTab())?.id !== activeTab.id) {
      return;
    }

    const sourceFrame = context.comms?.sourceFrame
      ?? (context.comms?.sender?.tab?.id !== undefined && context.comms.sender.frameId !== undefined
        ? {
          tabId: context.comms.sender.tab.id,
          frameId: context.comms.sender.frameId
        }
        : undefined);

    this.eventBus.send(
      'set-current-site',
      {
        site,
        tabHostname,
      },
      {
        comms: {
          forwardTo: sourceFrame ? 'contentScript' : requestCameFromPopup ? 'popup' : 'active'
        },
        ...(sourceFrame ? {
          tab: sourceFrame.tabId,
          frame: sourceFrame.frameId
        } : {})
      }
    )
  }

  async getCurrentTab() {
    return (await chrome.tabs.query({active: true, lastFocusedWindow: true}))[0];
  }


  private populateFrameVideoStatus(tabId: number, hostnames: string[]) {
    const out: HostInfo[] = [];

    for (const host of hostnames) {
      let video = {hasVideo: false, minEnvironment: ExtensionEnvironment.Normal, maxEnvironment: ExtensionEnvironment.Fullscreen};

      for (const frameKey in this.videoTabs[tabId].frames) {
        const frame = this.videoTabs[tabId].frames[frameKey];

        if (frame.host === host) {
          video.hasVideo = true;
          if (frame.environment > video.maxEnvironment) {
            video.maxEnvironment = frame.environment;
          }
          if (frame.environment < video.minEnvironment) {
            video.minEnvironment = frame.environment;
          }
        }
      }

      out.push({
        host,
        ...video,
      })
    }

    return out;
  }

  /**
   * Returns currently controlled video tab.
   */
  private _lastVideoTabData: any | undefined;
  async getVideoTab(ctab: chrome.tabs.Tab) {

    if (!ctab || !ctab.id) {
      return {
        host: 'INVALID SITE',
        frames: [],
        hostnames: [],
      }
    }

    const hostnames = this.comms.listUniqueFrameHosts(ctab.id);

    // No video has been registered for this tab (e.g. reddit front page, or a browser-internal page).
    // We still want the popup to work for regular pages, so we build the site info from the tab URL
    // instead of leaving the popup waiting for a reply that never comes.
    if (!this.videoTabs[ctab.id]) {
      const host = ctab.url ? this.extractHostname(ctab.url) : undefined;

      if (!host || !/^https?:|^file:/.test(ctab.url ?? '')) {
        // problematic page (browser settings, new tab page, etc.)
        return {
          host: 'INVALID SITE',
          frames: [],
          hostnames: [],
        }
      }

      return {
        host,
        hostnames: hostnames.length ? hostnames : [host],
        populatedHostnames: [],
        frames: [],
        selected: this.selectedSubitem,
      };
    }

    // if video is older than PageInfo's video rescan period (+ 4000ms of grace),
    // we clean it up from videoTabs[tabId].frames array.
    const ageLimit = Date.now() - this.settings.active.pageInfo.timeouts.rescan - 4000;
    try {
      for (const key in this.videoTabs[ctab.id].frames) {
        if (this.videoTabs[ctab.id].frames[key].registerTime < ageLimit) {
          delete this.videoTabs[ctab.id].frames[key];
        }
      }
    } catch (e) {
      // something went wrong. There's prolly no frames.
      // this probably shouldn't ever run.
      return {
        host: this.extractHostname(ctab.url),
        hostnames: [],
        frames: [],
        selected: this.selectedSubitem
      }
    }

    // Ensure hostnames with videos come before hostnames without videos
    // Also ensure hostnames are sorted alphabetically
    const populatedHostnames = this.populateFrameVideoStatus(ctab.id, hostnames);
    populatedHostnames.sort((a: HostInfo, b: HostInfo) => {
      return a.hasVideo === b.hasVideo
        ? a.host === b.host ? 0 : a.host < b.host ? -1 : 1
        : a.hasVideo < b.hasVideo ? 1 : -1;
    });

    this._lastVideoTabData = {
      host: this.extractHostname(ctab.url),
      hostnames: populatedHostnames.map(x => x.host), // todo: try eliminating this
      populatedHostnames: populatedHostnames,
      selected: this.selectedSubitem
    };

    return this._lastVideoTabData;
  }

}
