/**
 * <OpenUIView>: render OpenUI Lang as a native Raycast screen, live while it streams.
 *
 *   <OpenUIView response={text} isStreaming={streaming} onAction={onAction} />
 */
import type { ReactElement } from "react";
import { ScreenView } from "../render/screens";
import { useOpenUI, type UseOpenUIOptions } from "../runtime/useOpenUI";

export type OpenUIViewProps = UseOpenUIOptions;

export function OpenUIView(props: OpenUIViewProps): ReactElement {
  const r = useOpenUI(props);
  return <ScreenView screen={r.lowered.screen} session={r.session} snapshot={r} />;
}
