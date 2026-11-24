'use client'

import { updateSceneImage } from '@/lib/actions/lesson-images'
import { ImageUploadField } from './image-upload-field'

export function SceneImagePanel({ contentSetId, initialUrl }: { contentSetId: string; initialUrl: string | null }) {
  return (
    <div className="bg-slate-50">
      <div className="max-w-2xl mx-auto px-6 pt-6">
        <ImageUploadField
          label="Scene image"
          initialUrl={initialUrl}
          onSave={(url) => updateSceneImage(contentSetId, url)}
        />
      </div>
    </div>
  )
}
