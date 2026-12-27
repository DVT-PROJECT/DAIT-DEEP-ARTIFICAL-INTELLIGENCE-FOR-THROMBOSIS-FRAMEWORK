import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStudyData } from './useStudyData'
import { useStudyVideo } from './useStudyVideo'
import { useStudyFeedback } from './useStudyFeedback'
import { useTrainingJob } from './useTrainingJob'
import { useContinueScanBatch } from './useContinueScanBatch'
import { useScanBatchMonitor } from './useScanBatchMonitor'
import { useReportDownload } from './useReportDownload'
import { useStudyLeaveNavigation } from './useStudyLeaveNavigation'
import type { RequiredField, StudyResultsProps } from '../trainingTypes'

export function useStudyResultsController(props: StudyResultsProps) {
  const { id } = useParams()
  const studyId = Number(id)
  const nav = useNavigate()
  const data = useStudyData(studyId, props.studyDataVersion ?? 0)
  const study = data.study?.study_id === studyId ? data.study : null
  const patientStudies = data.navigation.filter((item) => item.patient_id === study?.patient_id)
  const studyIndex = patientStudies.findIndex((item) => item.study_id === studyId)
  const previousStudyId = studyIndex >= 0 ? patientStudies[studyIndex + 1]?.study_id : undefined
  const nextStudyId = studyIndex > 0 ? patientStudies[studyIndex - 1]?.study_id : undefined
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogField, setDialogField] = useState<RequiredField>('prescription')
  const [dialogMessage, setDialogMessage] = useState('')
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [queueDismissed, setQueueDismissed] = useState(false)
  const [overviewExpanded, setOverviewExpanded] = useState(true)
  const [trainingJobId, setTrainingJobId] = useState<string | null>(null)
  const [scanBusy, setScanBusy] = useState(false)
  const [scanProgress, setScanProgress] = useState<number | undefined>()
  const [scanDetail, setScanDetail] = useState('')
  const prescriptionRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const continueRef = useRef<() => Promise<void>>(async () => {})
  const showDialog = (field: RequiredField, message: string) => {
    setDialogField(field); setDialogMessage(message); setDialogOpen(true)
  }
  const queued = study?.scan_job_id ? study.queued_frame_count ?? 0 : props.queuedFrameCount ?? 0
  const complete = !props.continueScanBusy && !scanBusy
    && (queued === 0 || study?.scan_next_starts_new_study === true)
    && (study?.images.length ?? 0) > 0
  const feedback = useStudyFeedback(study, complete, data.setError, showDialog, data.setStudy, setTrainingJobId)
  const openStudyReview = () => setReviewDialogOpen(true)
  const handleVideoEnded = () => {
    if (complete && !feedback.saved) setReviewDialogOpen(true)
  }
  const video = useStudyVideo(study, complete)
  const training = useTrainingJob(trainingJobId, data.setError)
  const continueBatch = useContinueScanBatch({
    currentStudy: study, studyId, nav, pendingFrameCount: queued, scanBatchBusy: scanBusy,
    setScanBatchBusy: setScanBusy, setScanBatchProgress: setScanProgress, setScanBatchDetail: setScanDetail,
    setError: data.setError, updateLoadedStudy: data.updateLoadedStudy, onContinueCapture: props.onContinueCapture,
    onStudyChanged: props.onScanBatchStudyChanged,
    queuedFrameCount: props.queuedFrameCount ?? 0,
  })
  const canLoadNextQueuedStudy = Boolean(study?.scan_job_id && queued > 0
    && study.scan_next_starts_new_study)
  const leaveNavigation = useStudyLeaveNavigation({
    nav, previousStudyId, nextStudyId, continueBatch,
    reviewSaved: feedback.saved && Boolean(feedback.text.trim()) && feedback.label !== null,
  })
  useEffect(() => { continueRef.current = continueBatch }, [continueBatch])
  useScanBatchMonitor({ currentStudy: study, studyId, nav, setStudy: data.setStudy, setError: data.setError,
    updateLoadedStudy: data.updateLoadedStudy, setBusy: setScanBusy, setProgress: setScanProgress,
    setDetail: setScanDetail, continueRef })
  useEffect(() => { setTrainingJobId(data.study?.training_job_id ?? null) }, [data.study?.study_id, data.study?.training_job_id])
  useEffect(() => { setOverviewExpanded(true) }, [studyId])
  useEffect(() => {
    if (scanBusy || props.continueScanBusy || queued > 0) setQueueDismissed(false)
  }, [scanBusy, props.continueScanBusy, queued])
  useEffect(() => { setQueueDismissed(false) }, [studyId])
  useEffect(() => {
    if (study?.study_id === studyId && queued > 0 && !study.scan_job_id && !scanBusy
      && !props.continueScanBusy && !props.continueScanError) void props.onContinueCapture?.()
  }, [study?.study_id, study?.scan_job_id, scanBusy, props.continueScanBusy, props.continueScanError, queued, studyId, props.onContinueCapture])
  const downloadReport = useReportDownload({ studyId, label: feedback.label, text: feedback.text,
    saved: feedback.saved, setError: data.setError, setValidationError: feedback.setValidationError, showDialog })
  const back = leaveNavigation.requestDashboard
  const isQueueComplete = complete && !props.watchingFolder && !data.error && !props.continueScanError
  return { ...props, ...data, study, studyId, nav, showDialog, dialogOpen, setDialogOpen, dialogField,
    dialogMessage, leaveOpen: leaveNavigation.open, setLeaveOpen: leaveNavigation.setOpen,
    leaveDestination: leaveNavigation.destination, confirmLeaveWithoutSaving: leaveNavigation.confirm,
    reviewDialogOpen, setReviewDialogOpen, openStudyReview,
    previousStudyId, nextStudyId, goToPreviousStudy: leaveNavigation.requestPrevious,
    goToNextStudy: leaveNavigation.requestNext, requestQueuedNextStudy: leaveNavigation.requestQueuedNext,
    canLoadNextQueuedStudy,
    handleVideoEnded,
    queueDismissed, setQueueDismissed, overviewExpanded, setOverviewExpanded, scanBusy,
    scanProgress, scanDetail, queued, complete, isQueueComplete, prescriptionRef,
    feedback, video, training, continueBatch, downloadReport, back }
}
