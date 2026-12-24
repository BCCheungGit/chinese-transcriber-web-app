/**
 * React hook wrapping `runPipeline`: a simple state machine
 * (idle → loading → ready | error), live progress, cancellation and
 * friendly error messages.
 */
import { useCallback, useRef, useState } from 'react'
import {
  describeTranscriptionError,
  runPipeline,
  TranscriptionCancelledError,
  type TranscriptionResult,
} from '../lib/pipeline'
import type { Rotation } from '../lib/preprocess'
import type { ProgressStage, ScriptLang } from '../lib/types'

export type TranscriptionStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface TranscriptionState {
  status: TranscriptionStatus
  /** 0–100 within the current run. */
  percent: number
  /** Engine stage behind `percent` (null outside loading). */
  stage: ProgressStage | null
  result: TranscriptionResult | null
  /** Friendly error message (status === 'error'). */
  error: string | null
}

const IDLE_STATE: TranscriptionState = {
  status: 'idle',
  percent: 0,
  stage: null,
  result: null,
  error: null,
}

const NO_TEXT_MESSAGE = 'No text found — try a closer photo in better light.'

function stageLabel(stage: ProgressStage): string {
  return stage === 'downloading' ? 'Downloading language model…' : 'Recognizing text…'
}

export interface UseTranscription {
  state: TranscriptionState
  /** Human-readable progress label while loading (else null). */
  statusLabel: string | null
  /** Run the pipeline on `file`, optionally rotating it clockwise first. */
  transcribe: (
    file: File,
    lang: ScriptLang,
    rotation?: Rotation,
    withEnglish?: boolean,
  ) => Promise<void>
  /** Cancel any in-flight run and return to idle. */
  cancel: () => void
}

export function useTranscription(): UseTranscription {
  const [state, setState] = useState<TranscriptionState>(IDLE_STATE)
  // Monotonic run id: a run may only update state while its id is current,
  // so cancellations and superseding runs are never overwritten by late
  // results from an older run.
  const runIdRef = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)

  const cancel = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    runIdRef.current += 1
    setState(IDLE_STATE)
  }, [])

  const transcribe = useCallback(
    async (file: File, lang: ScriptLang, rotation?: Rotation, withEnglish?: boolean) => {
      // Supersede any in-flight run.
      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller
      runIdRef.current += 1
      const runId = runIdRef.current
      const isCurrent = () => runId === runIdRef.current

      setState({ status: 'loading', percent: 0, stage: 'downloading', result: null, error: null })

      try {
        const result = await runPipeline(file, lang, {
          signal: controller.signal,
          rotation,
          withEnglish,
          onProgress: (percent, stage) => {
            if (!isCurrent()) return
            setState({ status: 'loading', percent, stage, result: null, error: null })
          },
        })
        if (!isCurrent()) return

        if (result.lines.length === 0) {
          setState({
            status: 'error',
            percent: 100,
            stage: null,
            result: null,
            error: NO_TEXT_MESSAGE,
          })
          return
        }
        setState({ status: 'ready', percent: 100, stage: null, result, error: null })
      } catch (error) {
        if (!isCurrent()) return
        if (error instanceof TranscriptionCancelledError) {
          setState(IDLE_STATE)
          return
        }
        setState({
          status: 'error',
          percent: 100,
          stage: null,
          result: null,
          error: describeTranscriptionError(error),
        })
      }
    },
    [],
  )

  const statusLabel =
    state.status === 'loading' && state.stage ? stageLabel(state.stage) : null

  return { state, statusLabel, transcribe, cancel }
}