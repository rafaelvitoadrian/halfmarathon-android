import { density } from './density'
import type { Point } from './model'
self.onmessage = (event: MessageEvent<Point[][]>) => self.postMessage(density(event.data))
