export interface AardPerformanceData {
  start: number;
  // all times are cumulative (measured from `start`); -1 = not measured
  draw: number;
  getImage: number;
  scan: number;
}


export class AardTimer {
  private static readonly SAMPLE_COUNT = 100;
  private currentIndex: number = -1;

  private aardPerformanceDataBuffer: AardPerformanceData[];

  current: AardPerformanceData;
  previous: AardPerformanceData;
  average: AardPerformanceData;
  // slowest sample out of the last SAMPLE_COUNT samples
  onePercentLow: AardPerformanceData;


  constructor() {
    // we need to deep clone, otherwise all buffer objects will point to the same object
    // (this makes calculating averages impossible)
    this.aardPerformanceDataBuffer = JSON.parse(JSON.stringify(new Array<AardPerformanceData>(AardTimer.SAMPLE_COUNT).fill(this.getEmptyMeasurement())));
    this.current = this.aardPerformanceDataBuffer[0];
    this.previous = undefined;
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
    this.previous = this.current;
    this.clearMeasurement(this.currentIndex);

    // TODO: reset values
    this.current = this.aardPerformanceDataBuffer[this.currentIndex];
  }

  /**
   * Recalculates average and 1% low from scratch. Only samples in which a stage was measured
   * (!== -1) count towards that stage's average; the 1% low is the slowest fully measured sample.
   */
  getAverage() {
    const stages = ['draw', 'getImage', 'scan'] as const;

    for (const stage of stages) {
      let sum = 0;
      let count = 0;

      for (const sample of this.aardPerformanceDataBuffer) {
        if (sample[stage] !== -1) {
          sum += sample[stage];
          count++;
        }
      }

      this.average[stage] = count ? sum / count : -1;
    }

    let worst: AardPerformanceData | undefined;
    for (const sample of this.aardPerformanceDataBuffer) {
      if (sample.scan !== -1 && sample.getImage !== -1 && sample.draw !== -1 && (!worst || sample.scan > worst.scan)) {
        worst = sample;
      }
    }
    for (const stage of stages) {
      this.onePercentLow[stage] = worst ? worst[stage] : -1;
    }
  }
}
