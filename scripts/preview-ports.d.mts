export declare const PREVIEW_PORTS: readonly number[];
export declare function listenersIn(netstat: string, ports: readonly number[]): number[];
export declare function leftOver(before: readonly number[], after: readonly number[]): number[];
export declare function listeners(ports?: readonly number[]): number[];
export declare function closeLeftOver(before: readonly number[], ports?: readonly number[]): void;
