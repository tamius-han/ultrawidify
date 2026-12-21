import { computeMouseModifiers } from '@src/common/utils/computeMouseModifiers';
import extensionCss from '@src/main.css?inline';
import Settings from '../settings/Settings';
import { populateCssFonts } from '@src/ext/module/uwui/populateCssFonts';

export class AlignmentOverlay {
  private host?: HTMLDivElement;
  private grid?: HTMLDivElement;
  private cells: HTMLDivElement[] = [];
  private idleTimer?: number;
  private resizeObserver?: ResizeObserver;

  constructor(private settings: Settings) {}

  mount(anchorElement: HTMLElement) {
    this.destroy();

    const host = document.createElement('div');
    host.classList.add('uw-ultrawidify-container-root');
    Object.assign(host.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      boxSizing: 'border-box',
      border: '0',
      zIndex: '2147483639',
      pointerEvents: 'none',
      background: 'transparent',
    });

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    const css = populateCssFonts(extensionCss);
    style.textContent = css;
    shadow.appendChild(style);

    const gridStyle = document.createElement('style');
    gridStyle.textContent = `
      .uw-alignment-grid {
        position: absolute;
        inset: 0;
        display: none;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        grid-template-rows: repeat(3, minmax(0, 1fr));
        pointer-events: none;
        width: 100%;
        height: 100%;

        background-color: #00000033;
        backdrop-filter: blur(2px);
      }
      .uw-alignment-grid.uw-visible { display: grid; }

      .uw-alignment-cell {
        .message {
          width: 100%;
          height: 100%;

          text-align: center;
          color: #fff;

          filter: drop-shadow(0 0 6px black);
        }
      }
      .uw-alignment-cell.uw-hovered {
        background: color-mix(in srgb, var(--color-primary) 25%, transparent);
      }
      .uw-alignment-line {
        position: absolute;
        background: color-mix(in srgb, var(--color-primary) 50%, transparent);
        box-shadow: 0 0 0 1px rgb(0 0 0 / 50%);
      }
      .uw-alignment-line.vertical {
        top: 0;
        bottom: 0;
        width: 2px;
        transform: translateX(-50%);
      }
      .uw-alignment-line.horizontal {
        left: 0;
        right: 0;
        height: 2px;
        transform: translateY(-50%);
      }
    `;
    shadow.appendChild(gridStyle);

    const grid = document.createElement('div');
    grid.innerHTML = `
      <div class="uw-alignment-cell n w"></div>
      <div class="uw-alignment-cell n"></div>
      <div class="uw-alignment-cell ne"></div>

      <div class="uw-alignment-cell w"></div>
      <div class="uw-alignment-cell c relative">
        <div class="absolute w-100 h-100 flex flex-col items-center justify-center z-10 message">
          Set alignment by moving mouse to desired region.
          <br/>
          <br/>
          <small>
            You can hide this overlay or change activation keys.<br/>
            Open settings and go to the <i>Control options</i> → <i>Mouse options</i> segment.
          </small>
        </div>
      </div>
      <div class="uw-alignment-cell e"></div>

      <div class="uw-alignment-cell sw"></div>
      <div class="uw-alignment-cell s"></div>
      <div class="uw-alignment-cell se"></div>

      <div class="uw-alignment-line vertical" style="left: 33.333333%"></div>
      <div class="uw-alignment-line vertical" style="left: 66.666667%"></div>
      <div class="uw-alignment-line horizontal" style="top: 33.333333%"></div>
      <div class="uw-alignment-line horizontal" style="top: 66.666667%"></div>
    `;

    grid.className = 'uw-alignment-grid';
    this.cells = Array.from(grid.querySelectorAll<HTMLDivElement>('.uw-alignment-cell'));
    shadow.appendChild(grid);
    anchorElement.appendChild(host);
    this.host = host;
    this.grid = grid;
    this.positionHost();
    this.resizeObserver = new ResizeObserver(this.positionHost);
    this.resizeObserver.observe(anchorElement);

    document.addEventListener('mousemove', this.onMouseMove, true);
    document.addEventListener('keydown', this.onModifiersChanged, true);
    document.addEventListener('keyup', this.onModifiersChanged, true);
    document.addEventListener('mouseleave', this.hide);
    document.addEventListener('scroll', this.hide, true);
    window.addEventListener('resize', this.positionHost);
    this.settings.listenAfterChange(this.onSettingsChanged);
  }

  destroy() {
    document.removeEventListener('mousemove', this.onMouseMove, true);
    document.removeEventListener('keydown', this.onModifiersChanged, true);
    document.removeEventListener('keyup', this.onModifiersChanged, true);
    document.removeEventListener('mouseleave', this.hide);
    document.removeEventListener('scroll', this.hide, true);
    window.removeEventListener('resize', this.positionHost);
    this.settings.removeAfterChangeListener(this.onSettingsChanged);
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.hide();
    this.host?.remove();
    this.host = undefined;
    this.grid = undefined;
    this.cells = [];
  }

  private onMouseMove = (event: MouseEvent) => {
    const { computedActivation: activation, showOverlay } = this.settings.active.mouseOptions.alignment;
    const anchor = this.host?.parentElement;
    if (!showOverlay || !activation || computeMouseModifiers(event) !== activation || !anchor || !event.composedPath().includes(anchor)) {
      this.hide();
      return;
    }

    const rect = anchor.getBoundingClientRect();
    if (!rect.width || !rect.height || event.clientX < rect.left || event.clientX >= rect.right
      || event.clientY < rect.top || event.clientY >= rect.bottom) {
      this.hide();
      return;
    }

    this.positionHost();
    const column = Math.floor((event.clientX - rect.left) / rect.width * 3);
    const row = Math.floor((event.clientY - rect.top) / rect.height * 3);
    this.cells.forEach((cell, index) => cell.classList.toggle('uw-hovered', index === row * 3 + column));
    this.grid?.classList.add('uw-visible');

    window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(this.hide, 1000);
  };

  private onModifiersChanged = (event: KeyboardEvent) => {
    if (computeMouseModifiers(event) !== this.settings.active.mouseOptions.alignment.computedActivation) {
      this.hide();
    }
  };

  private onSettingsChanged = () => {
    if (!this.settings.active.mouseOptions.alignment.showOverlay) {
      this.hide();
    }
  };

  private positionHost = () => {
    const anchor = this.host?.parentElement;
    if (!this.host || !anchor) {
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const parent = this.host.offsetParent as HTMLElement | null;
    const parentRect = parent?.getBoundingClientRect();
    const scaleX = parent?.offsetWidth ? parentRect.width / parent.offsetWidth : 1;
    const scaleY = parent?.offsetHeight ? parentRect.height / parent.offsetHeight : 1;

    Object.assign(this.host.style, {
      left: `${(rect.left - (parentRect?.left ?? 0)) / (scaleX || 1) + (parent?.scrollLeft ?? window.scrollX) - (parent?.clientLeft ?? 0)}px`,
      top: `${(rect.top - (parentRect?.top ?? 0)) / (scaleY || 1) + (parent?.scrollTop ?? window.scrollY) - (parent?.clientTop ?? 0)}px`,
      width: `${rect.width / (scaleX || 1)}px`,
      height: `${rect.height / (scaleY || 1)}px`,
    });
  };

  private hide = () => {
    window.clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
    this.grid?.classList.remove('uw-visible');
  };
}
