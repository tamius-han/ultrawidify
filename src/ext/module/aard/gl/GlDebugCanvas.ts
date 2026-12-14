import { GlCanvas, GlCanvasOptions } from './GlCanvas';
import { LetterboxOrientation } from '../enums/letterbox-orientation.enum';
import type { AardTestResults, AardTestResult_SubtitleRegion } from '../interfaces/aard-test-results.interface';


const vsSource = `
  attribute vec4 aVertexPosition;
  attribute vec3 aVertexNormal;
  attribute vec2 aTextureCoord;

  uniform mat4 uNormalMatrix;
  uniform mat4 uModelViewMatrix;
  uniform mat4 uProjectionMatrix;

  varying highp vec2 vTextureCoord;

  void main(void) {
    gl_Position = uProjectionMatrix * aVertexPosition;
    vTextureCoord = vec2(aTextureCoord.x, 1.0 - aTextureCoord.y);
    // vTextureCoord = aTextureCoord;
  }
`;

const fSource = `
precision mediump float;

uniform sampler2D u_texture;
// uniform sampler1D u_colorTexture; // Array of replacement colors
uniform vec3 u_colors[16];
uniform vec3 u_colors2[16];
varying vec2 vTextureCoord;

void main() {
  vec4 color = texture2D(u_texture, vTextureCoord);
  int alphaIndex = int(color.a * 255.0 + 0.5);

  if (alphaIndex == 255) {                                         // convert to grayscale on normal alpha
    float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    gl_FragColor = vec4(vec3(gray), 1.0);
  } else if (alphaIndex < 16) {                                    // use custom color where possible
    // no 1D textures in webgl, only webgl2 maybe
    // vec3 selectedColor = texture1D(u_colorTexture, float(alphaIndex) / 15.0).rgb;
    // gl_FragColor = vec4(selectedColor, 1.0);

    vec3 selectedColor;
    if (alphaIndex == 0) selectedColor = u_colors[0];
    else if (alphaIndex == 1)  selectedColor = u_colors[1];
    else if (alphaIndex == 2)  selectedColor = u_colors[2];
    else if (alphaIndex == 3)  selectedColor = u_colors[3];
    else if (alphaIndex == 4)  selectedColor = u_colors[4];
    else if (alphaIndex == 5)  selectedColor = u_colors[5];
    else if (alphaIndex == 6)  selectedColor = u_colors[6];
    else if (alphaIndex == 7)  selectedColor = u_colors[7];
    else if (alphaIndex == 8)  selectedColor = u_colors[8];
    else if (alphaIndex == 9)  selectedColor = u_colors[9];
    else if (alphaIndex == 10) selectedColor = u_colors[10];
    else if (alphaIndex == 11) selectedColor = u_colors[11];
    else if (alphaIndex == 12) selectedColor = u_colors[12];
    else if (alphaIndex == 13) selectedColor = u_colors[13];
    else if (alphaIndex == 14) selectedColor = u_colors[14];
    else selectedColor = u_colors[15];

    gl_FragColor = vec4(selectedColor, 1.0);
  } else if (alphaIndex < 32) {
    alphaIndex -= 16;
    vec3 selectedColor;
    if (alphaIndex == 0) selectedColor = u_colors2[0];
    else if (alphaIndex == 1)  selectedColor = u_colors2[1];
    else if (alphaIndex == 2)  selectedColor = u_colors2[2];
    else if (alphaIndex == 3)  selectedColor = u_colors2[3];
    else if (alphaIndex == 4)  selectedColor = u_colors2[4];
    else if (alphaIndex == 5)  selectedColor = u_colors2[5];
    else if (alphaIndex == 6)  selectedColor = u_colors2[6];
    else if (alphaIndex == 7)  selectedColor = u_colors2[7];
    else if (alphaIndex == 8)  selectedColor = u_colors2[8];
    else if (alphaIndex == 9)  selectedColor = u_colors2[9];
    else if (alphaIndex == 10) selectedColor = u_colors2[10];
    else if (alphaIndex == 11) selectedColor = u_colors2[11];
    else if (alphaIndex == 12) selectedColor = u_colors2[12];
    else if (alphaIndex == 13) selectedColor = u_colors2[13];
    else if (alphaIndex == 14) selectedColor = u_colors2[14];
    else selectedColor = u_colors2[15];

    gl_FragColor = vec4(selectedColor, 1.0);
  } else {                                                         // red channel only as fallback
    gl_FragColor = vec4(color.r, 0.0, 0.0, 1.0);
  }
}
`;

export enum GlDebugType {
  BlackLevelSample = 0,
  GuardLineOk = 1,
  GuardLineViolation = 2,
  GuardLineCornerOk = 3,
  GuardLineCornerViolation = 4,
  ImageLineThresholdReached = 5,
  ImageLineOk = 6,
  ImageLineFail = 7,
  EdgeScanProbe = 8,
  EdgeScanHit = 9,
  SlopeTestDarkOk = 10,
  SlopeTestDarkViolation = 11,
  SubtitleThresholdOff = 12,
  SubtitleThresholdOn = 13,
  SubtitleThresholdNone = 14,
  LetterboxOrientationScanImageDetection = 15,
  LetterboxOrientationScanTrace = 16,
  FirstInvalidation = 17,
  FirstSubtitle = 18,
  FirstImage = 19,
  MarkerOutline = 20,
  LastAppliedOffset = 21,
}

export class GlDebugCanvas extends GlCanvas {
  get type() {
    return 'webgl-debug';
  }

  private debugColors = [
    0.1, 0.1, 0.35,    // 0 - black level sample
    0.3, 1.0, 0.6,     // 1 - guard line ok
    1.0, 0.1, 0.1,     // 2 - guard line violation
    0.1, 0.5, 0.3,     // 3 - guard line corner ok
    0.5, 0.0, 0.0,     // 4 - guard line corner violation
    1.0, 1.0, 1.0,     // 5 - image line threshold reached (stop checking)
    0.7, 0.7, 0.7,     // 6 - image line ok
    0.2, 0.2, 0.6,     // 7 - image line fail
    0.1, 0.1, 0.4,     // 8 - edge scan probe
    0.4, 0.4, 1.0,     // 9 - edge scan hit
    0.2, 0.4, 0.6,     // 10 - slope test ok
    1.0, 0.0, 0.0,     // 11 - slope test fail
    0.1, 0.1, 0.3,     // 12 - first subtitle off pixel
    1.0, 1.6, 0.0,     // 13 - first subtitle on pixel
    0.5, 0.5, 0.0,     // 14 - pixel subtitle — no threshold
    1.0, 0.0, 0.0,     // 15 - letterbox scan image detection
  ];
  private debugColors2 = [
    0.4, 0.3, 0.2,      // 16 - letterbox scan image trace
    1.0, 0.0, 0.0,      // 17 - first invalidation
    78 / 255, 78 / 255, 1.0, // 18 - first subtitle
    0.0, 241 / 255, 193 / 255, // 19 - first image
    0.0, 0.0, 0.0,      // 20 - marker outline
    100 / 255, 37 / 255, 159 / 255, // 21 - last applied offset
    0.0, 0.0, 0.0,      // 22
    0.0, 0.0, 0.0,      // 23
    0.0, 0.0, 0.0,      // 24
    0.0, 0.0, 0.0,      // 25
    0.0, 0.0, 0.0,      // 26
    0.0, 0.0, 0.0,      // 27
    0.0, 0.0, 0.0,      // 28
    0.0, 0.0, 0.0,      // 29
    0.0, 0.0, 0.0,      // 30
    0.0, 0.0, 0.0,      // 31
  ]

  constructor (options: GlCanvasOptions) {
    super(options);
    this.canvas.id = options.id!;
  }

  protected loadShaders() {
    const vertexShader = this.loadShader(this.gl.VERTEX_SHADER, vsSource);
    const fragmentShader = this.loadShader(this.gl.FRAGMENT_SHADER, fSource);

    return {vertexShader, fragmentShader};
  }

  show() {
    this.enableFx();

    // this.canvas.style.position = 'fixed';
    // this.canvas.style.top = '0';
    // this.canvas.style.right = '0';
    // this.canvas.style.zIndex = '99999999';
    // this.canvas.style.transform = 'scale(3)';
    // this.canvas.style.transformOrigin = 'top right';
    // this.canvas.style.imageRendering = 'pixelated';

    // document.body.appendChild(
    //   this.canvas
    // );
  }

  enableFx() {
    this.gl.useProgram(this.programInfo.program)
    this.gl.uniform3fv((this.programInfo.uniformLocations as any).debugColors, this.debugColors);
    this.gl.uniform3fv((this.programInfo.uniformLocations as any).debugColors2, this.debugColors2);
  }

  drawBuffer(
    buffer: Uint8Array,
    regions: {top: AardTestResult_SubtitleRegion, bottom: AardTestResult_SubtitleRegion},
    stability: AardTestResults['stability'],
    orientation?: LetterboxOrientation.Letterbox | LetterboxOrientation.Pillarbox,
  ) {
    if (orientation !== undefined) {
      const horizontal = orientation === LetterboxOrientation.Letterbox;
      const lineCount = horizontal ? this.height : this.width;
      const scanRegions = [regions.top, regions.bottom];

      for (const region of scanRegions) {
        if (region.firstInvalidation !== region.firstImage && region.firstInvalidation !== region.firstSubtitle) {
          this.drawMarker(buffer, region.firstInvalidation, lineCount, horizontal, 8, GlDebugType.FirstInvalidation, true, 'cross');
        }
      }
      for (const region of scanRegions) {
        this.drawMarker(buffer, region.firstSubtitle, lineCount, horizontal, 16, GlDebugType.FirstSubtitle, true, 'arrow');
      }
      for (const region of scanRegions) {
        this.drawMarker(buffer, region.firstImage, lineCount, horizontal, 24, GlDebugType.FirstImage, false, 'arrow');
      }
      if (regions.top.firstImage === -1) {
        this.drawMarker(buffer, stability.lastAppliedFrontOffset, lineCount, horizontal, 24, GlDebugType.LastAppliedOffset, true, 'plus');
      }
      if (regions.bottom.firstImage === -1) {
        this.drawMarker(buffer, stability.lastAppliedBackOffset, lineCount, horizontal, 24, GlDebugType.LastAppliedOffset, true, 'plus');
      }
    }
    this.updateTextureBuffer(buffer);
  }

  private drawMarker(
    buffer: Uint8Array,
    line: number,
    lineCount: number,
    horizontal: boolean,
    offset: number,
    color: GlDebugType,
    dotted: boolean,
    shape: 'cross' | 'arrow' | 'plus',
  ) {
    if (!Number.isFinite(line) || line < 0 || line >= lineCount) {
      return;
    }
    line = Math.round(line);
    if (line >= lineCount) {
      return;
    }

    const edgeSize = horizontal ? this.width : this.height;
    const mark = (along: number, across: number, mirrored: boolean, markColor: GlDebugType) => {
      const edgePosition = mirrored ? edgeSize - 1 - along : along;
      const linePosition = line + across;
      if (edgePosition < 0 || edgePosition >= edgeSize || linePosition < 0 || linePosition >= lineCount) {
        return;
      }
      const x = horizontal ? edgePosition : linePosition;
      const y = horizontal ? linePosition : edgePosition;
      buffer[(y * this.width + x) * 4 + 3] = markColor;
    };

    for (const mirrored of [false, true]) {
      const drawGroup = (outline: boolean) => {
        const pixel = (along: number, across: number) => {
          if (outline) {
            for (let dx = -1; dx <= 1; dx++) {
              for (let dy = -1; dy <= 1; dy++) {
                mark(along + dx, across + dy, mirrored, GlDebugType.MarkerOutline);
              }
            }
          } else {
            mark(along, across, mirrored, color);
          }
        };
        for (let i = 0; i < 32; i++) {
          if (!dotted || i % 2 === 0) {
            pixel(offset + i, 0);
          }
        }
        if (shape === 'cross') {
          for (let i = -3; i <= 3; i++) {
            pixel(offset + i, i);
            pixel(offset + i, -i);
          }
        } else if (shape === 'plus') {
          for (let i = -3; i <= 3; i++) {
            pixel(offset + i, 0);
            pixel(offset, i);
          }
        } else {
          for (let i = 0; i < 7; i++) {
            const halfHeight = Math.floor((6 - i) / 2);
            for (let j = -halfHeight; j <= halfHeight; j++) {
              pixel(offset + i, j);
            }
          }
        }
      };
      drawGroup(true);
      drawGroup(false);
    }
  }

  protected initWebgl() {
    super.initWebgl();

    (this.programInfo.uniformLocations as any).debugColors = this.gl.getUniformLocation(this.programInfo.program, 'u_colors');
    (this.programInfo.uniformLocations as any).debugColors2 = this.gl.getUniformLocation(this.programInfo.program, 'u_colors2');
  }

  protected updateTextureBuffer(buffer: Uint8Array) {
    // this.updateTexture(null);
    this.gl.texSubImage2D(
      this.gl.TEXTURE_2D,
      0,
      0,
      0,
      this.width,
      this.height,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
      buffer
    );
    this.drawScene();
  };
}
