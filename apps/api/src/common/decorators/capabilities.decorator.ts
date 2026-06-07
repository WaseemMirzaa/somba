import { SetMetadata } from '@nestjs/common';
import type { Capability } from '@somba/contracts';

export const CAPABILITIES_KEY = 'capabilities';

/** Restrict a route to users possessing all of the given capabilities. */
export const Capabilities = (...caps: Capability[]) => SetMetadata(CAPABILITIES_KEY, caps);
