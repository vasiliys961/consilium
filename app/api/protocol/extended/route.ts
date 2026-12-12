import {withModelMode} from '@/lib/model-mode';
import {extendedProtocolPost} from '@/lib/protocol-extension-http';
export const maxDuration=300;
export const POST=withModelMode(request=>extendedProtocolPost(request));
