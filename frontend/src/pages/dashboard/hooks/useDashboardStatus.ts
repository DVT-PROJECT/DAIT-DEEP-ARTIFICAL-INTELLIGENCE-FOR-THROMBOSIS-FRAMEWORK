import { useRef, useState } from 'react';

export function useDashboardStatus() {
  const [err, setErr] = useState<string | null>(null);
  const [networkErrorOpen, setNetworkErrorOpen] = useState(false);
  const [networkErrorMessage, setNetworkErrorMessage] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preparingUpload, setPreparingUpload] = useState(false);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [busyLabel, setBusyLabel] = useState('Processing…');
  const [busyProgress, setBusyProgress] = useState<number | undefined>(undefined);
  const [busyDetail, setBusyDetail] = useState('');
  return {
    err, setErr, networkErrorOpen, setNetworkErrorOpen, networkErrorMessage, setNetworkErrorMessage,
    actionFeedback, setActionFeedback, busy, setBusy, preparingUpload, setPreparingUpload, busyRef,
    busyLabel, setBusyLabel, busyProgress, setBusyProgress, busyDetail, setBusyDetail,
  };
}
