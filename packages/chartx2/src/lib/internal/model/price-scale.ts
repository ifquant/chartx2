import type { Coordinate } from "./coordinate";
import { PriceRangeImpl } from "./price-range-impl";

export type PriceScaleMode = "normal" | "logarithmic" | "percentage" | "indexed-to-100";

export type PriceScaleOptions = {
  mode: PriceScaleMode;
  invertScale: boolean;
  autoScale: boolean;
  baseValue: number | null;
};

export class PriceScale {
  private height = 0;
  private priceRange: PriceRangeImpl | null = null;
  private mode: PriceScaleMode = "normal";
  private invertScale = false;
  private autoScale = true;
  private baseValue: number | null = null;

  public applyOptions(options: {
    height?: number;
    priceRange?: PriceRangeImpl | null;
    mode?: PriceScaleMode;
    invertScale?: boolean;
    autoScale?: boolean;
    baseValue?: number | null;
  }): void {
    if (options.height !== undefined) {
      this.height = options.height;
    }

    if (options.priceRange !== undefined) {
      this.priceRange = options.priceRange;
    }

    if (options.mode !== undefined) {
      this.mode = options.mode;
    }

    if (options.invertScale !== undefined) {
      this.invertScale = options.invertScale;
    }

    if (options.autoScale !== undefined) {
      this.autoScale = options.autoScale;
    }

    if (options.baseValue !== undefined) {
      this.baseValue = options.baseValue;
    }
  }

  public getOptions(): PriceScaleOptions {
    return {
      mode: this.mode,
      invertScale: this.invertScale,
      autoScale: this.autoScale,
      baseValue: this.baseValue,
    };
  }

  public getMode(): PriceScaleMode {
    return this.mode;
  }

  public isInverted(): boolean {
    return this.invertScale;
  }

  public isAutoScale(): boolean {
    return this.autoScale;
  }

  public getBaseValue(): number | null {
    return this.baseValue;
  }

  public setHeight(height: number): void {
    this.height = height;
  }

  public setPriceRange(priceRange: PriceRangeImpl | null): void {
    this.priceRange = priceRange;
  }

  public getPriceRange(): PriceRangeImpl | null {
    return this.priceRange;
  }

  private usesLogarithmicTransform(): boolean {
    return (
      this.mode === "logarithmic"
      && this.priceRange !== null
      && this.priceRange.minValue() > 0
      && this.priceRange.maxValue() > 0
    );
  }

  public formatValue(price: number): string | null {
    if (!Number.isFinite(price)) {
      return null;
    }
    const base = this.baseValue;
    if (base === null || !Number.isFinite(base) || base === 0) {
      return null;
    }
    if (this.mode === "percentage") {
      const pct = ((price - base) / Math.abs(base)) * 100;
      const sign = pct > 0 ? "+" : "";
      return `${sign}${pct.toFixed(2)}%`;
    }
    if (this.mode === "indexed-to-100") {
      const indexed = (price / Math.abs(base)) * 100;
      return indexed.toFixed(2);
    }
    return null;
  }

  public priceToCoordinate(price: number): Coordinate | null {
    if (this.priceRange === null || this.height <= 0) {
      return null;
    }

    if (this.usesLogarithmicTransform()) {
      const minVal = this.priceRange.minValue();
      const maxVal = this.priceRange.maxValue();
      const logMin = Math.log10(minVal);
      const logMax = Math.log10(maxVal);
      const logSpan = logMax - logMin;
      if (logSpan === 0) {
        return (this.height * 0.5) as Coordinate;
      }
      const safePrice = Math.max(price, minVal * 1e-6);
      const logPrice = Math.log10(safePrice);
      const normalRatio = (logMax - logPrice) / logSpan;
      const ratio = this.invertScale ? 1 - normalRatio : normalRatio;
      return (ratio * this.height) as Coordinate;
    }

    const length = this.priceRange.length();
    if (length === 0) {
      return (this.height * 0.5) as Coordinate;
    }

    const normalRatio = (this.priceRange.maxValue() - price) / length;
    const ratio = this.invertScale ? 1 - normalRatio : normalRatio;
    return (ratio * this.height) as Coordinate;
  }

  public coordinateToPrice(coordinate: number): number | null {
    if (this.priceRange === null || this.height <= 0) {
      return null;
    }

    const rawRatio = coordinate / this.height;
    const ratio = this.invertScale ? 1 - rawRatio : rawRatio;

    if (this.usesLogarithmicTransform()) {
      const minVal = this.priceRange.minValue();
      const maxVal = this.priceRange.maxValue();
      const logMin = Math.log10(minVal);
      const logMax = Math.log10(maxVal);
      const logSpan = logMax - logMin;
      if (logSpan === 0) {
        return maxVal;
      }
      return Math.pow(10, logMax - ratio * logSpan);
    }

    const length = this.priceRange.length();
    if (length === 0) {
      return this.priceRange.maxValue();
    }

    return this.priceRange.maxValue() - ratio * length;
  }
}
