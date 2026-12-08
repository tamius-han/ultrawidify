export interface AardPerformanceData {
  start: number;
  // all times are cumulative (measured from `start`); -1 = not measured
  draw: number;
  getImage: number;
  scan: number;
}


export class AardTimer {
  private static readonly SAMPLE_COUNT = 100;
  private static readonly STAGES = ['draw', 'getImage', 'scan'] as const;
  private currentIndex: number = -1;

  private aardPerformanceDataBuffer: AardPerformanceData[];

  current: AardPerformanceData;
  average: AardPerformanceData;
  // slowest sample out of the last SAMPLE_COUNT samples
  onePercentLow: AardPerformanceData;


  constructor() {
    // we need to deep clone, otherwise all buffer objects will point to the same object
    // (this makes calculating averages impossible)
    this.aardPerformanceDataBuffer = JSON.parse(JSON.stringify(new Array<AardPerformanceData>(AardTimer.SAMPLE_COUNT).fill(this.getEmptyMeasurement())));
    this.current = this.aardPerformanceDataBuffer[0];
    this.onePercentLow = this.getEmptyMeasurement();
    this.average = this.getEmptyMeasurement();
  }

  private getEmptyMeasurement(): AardPerformanceData {
    return {
      start: -1,
      draw: -1,
      getImage: -1,
      scan: -1,
    }
  };

  private clearMeasurement(index: number) {
    this.aardPerformanceDataBuffer[index].draw = -1;
    this.aardPerformanceDataBuffer[index].getImage = -1;
    this.aardPerformanceDataBuffer[index].scan = -1;
  }

  next() {
    // go to next buffer position;
    this.currentIndex = (this.currentIndex + 1) % this.aardPerformanceDataBuffer.length;
    this.clearMeasurement(this.currentIndex);

    // TODO: reset values
    this.current = this.aardPerformanceDataBuffer[this.currentIndex];
  }

  /**
   * Recalculates average and 1% low from scratch. Only samples in which a stage was measured
   * (!== -1) count towards that stage's average; the 1% low is the slowest fully measured sample.
   */
  getAverage() {
    this.average.draw = 0;
    this.average.getImage = 0;
    this.average.scan = 0;
    this.onePercentLow.draw = 0;
    this.onePercentLow.getImage = 0;
    this.onePercentLow.scan = 0;

    for (let i = 0; i < this.aardPerformanceDataBuffer.length; i++) {;

      if (this.aardPerformanceDataBuffer[i].draw !== -1) {
        this.average.draw += this.aardPerformanceDataBuffer[i].draw;

        if (!this.onePercentLow.draw || this.aardPerformanceDataBuffer[i].draw > this.onePercentLow.draw) {
          this.onePercentLow.draw = this.aardPerformanceDataBuffer[i].draw;
        }
      }
      if (this.aardPerformanceDataBuffer[i].getImage !== -1) {
        this.average.getImage += this.aardPerformanceDataBuffer[i].getImage;

        if (!this.onePercentLow.getImage || this.aardPerformanceDataBuffer[i].getImage > this.onePercentLow.getImage) {
          this.onePercentLow.getImage = this.aardPerformanceDataBuffer[i].getImage;
        }
      }
      if (this.aardPerformanceDataBuffer[i].scan !== -1) {
        this.average.scan += this.aardPerformanceDataBuffer[i].scan;

        if (!this.onePercentLow.scan || this.aardPerformanceDataBuffer[i].scan > this.onePercentLow.scan) {
          this.onePercentLow.scan = this.aardPerformanceDataBuffer[i].scan;
        }
      }
    }

    this.average.draw /= this.aardPerformanceDataBuffer.length;
    this.average.getImage /= this.aardPerformanceDataBuffer.length;
    this.average.scan /= this.aardPerformanceDataBuffer.length;
  }
}
