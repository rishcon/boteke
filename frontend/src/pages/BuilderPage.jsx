import { useState } from 'react'
import {
  Background, Controls, MiniMap, ReactFlow, ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { X } from 'lucide-react'

import { defaultEdgeOptions } from '../components/builder/constants'
import { nodeTypes } from '../components/builder/FlowNode'
import { BuilderToast } from '../components/builder/BuilderToast'
import { BuilderTopbar } from '../components/builder/BuilderTopbar'
import { ConnectModal } from '../components/builder/ConnectModal'
import { EmulatorPanel } from '../components/builder/EmulatorPanel'
import { Inspector } from '../components/builder/Inspector'
import { LeadsModal } from '../components/builder/LeadsModal'
import { MobileBuilderNotice } from '../components/builder/MobileBuilderNotice'
import { PalettePanel } from '../components/builder/PalettePanel'
import { SettingsModal } from '../components/builder/SettingsModal'
import { useBuilderController } from '../components/builder/useBuilderController'
import { ValidationPanel } from '../components/builder/ValidationPanel'

function BuilderCanvas() {
  const builder = useBuilderController()
  const [emulatorOpen, setEmulatorOpen] = useState(false)

  if (builder.loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[80] flex min-h-0 flex-col bg-[#f7f9fc] text-slate-900">
      <BuilderTopbar
        bot={builder.bot}
        activeModal={builder.activeModal}
        saveState={builder.saveState}
        publishedAt={builder.publishedAt}
        historyLength={builder.historyLength}
        futureLength={builder.futureLength}
        emulatorOpen={emulatorOpen}
        onTogglePalette={() => builder.setPaletteOpen(value => !value)}
        onOpenModal={builder.openModal}
        onDashboard={() => builder.navigate('/dashboard')}
        onUndo={builder.undo}
        onRedo={builder.redo}
        onFitView={() => builder.reactFlow.fitView({ padding: 0.2 })}
        onPublish={builder.publish}
        onToggleEmulator={() => setEmulatorOpen(v => !v)}
      />

      <div className="relative hidden flex-1 min-h-0 overflow-hidden lg:block">
        <BuilderToast notice={builder.notice} onClose={() => builder.setNotice(null)} />

        <PalettePanel
          open={builder.paletteOpen}
          onClose={() => builder.setPaletteOpen(value => !value)}
          tab={builder.paletteTab}
          onTabChange={builder.setPaletteTab}
          onAddNode={builder.addNode}
          onApplyPreset={builder.applyPreset}
        />

        <main
          className="absolute inset-0"
          onDrop={builder.onDrop}
          onDragOver={event => event.preventDefault()}
        >
          <ValidationPanel
            publishErrors={builder.publishErrors}
            validationErrors={builder.validationErrors}
            onClearPublishErrors={() => builder.setPublishErrors([])}
          />

          <ReactFlow
            nodes={builder.nodesWithCounts}
            edges={builder.edges}
            nodeTypes={nodeTypes}
            onNodesChange={builder.onNodesChange}
            onEdgesChange={builder.onEdgesChange}
            onConnect={builder.onConnect}
            onNodeClick={(_, node) => builder.setSelected({ type: 'node', id: node.id })}
            onEdgeClick={(_, edge) => builder.setSelected({ type: 'edge', id: edge.id })}
            onPaneClick={() => builder.setSelected(null)}
            defaultEdgeOptions={defaultEdgeOptions}
            fitView
            proOptions={{ hideAttribution: true }}
            className="builder-flow"
          >
            <Background color="#d7deea" gap={22} size={1.2} />
            <Controls position="left-center" />
            <MiniMap position="bottom-right" pannable zoomable nodeStrokeWidth={3} maskColor="rgba(248,250,252,0.75)" />
          </ReactFlow>
        </main>

        {(builder.selectedNode || builder.selectedEdge) && (
          <aside className="builder-inspector-panel absolute bottom-5 right-5 top-5 z-30 w-[410px] shrink-0 overflow-hidden rounded-[26px] border border-slate-200 bg-white/96 shadow-2xl shadow-slate-900/15 backdrop-blur-xl">
            <button onClick={() => builder.setSelected(null)} className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600">
              <X size={16} />
            </button>
            <Inspector
              selectedNode={builder.selectedNode}
              selectedEdge={builder.selectedEdge}
              forms={builder.forms}
              nodes={builder.nodes}
              edges={builder.edges}
              onUpdateNode={builder.updateNodeData}
              onUpdateEdge={builder.updateEdgeData}
              onDeleteNode={builder.deleteNode}
              onDeleteEdge={builder.deleteEdge}
              onDuplicateNode={builder.duplicateNode}
              onCreateForm={builder.createDefaultForm}
              onAddMenuButton={builder.addMenuButton}
              onSelectEdge={edgeId => builder.setSelected({ type: 'edge', id: edgeId })}
              onUpdateFormQuestions={builder.updateFormQuestions}
            />
          </aside>
        )}

        {builder.activeModal === 'leads' && (
          <LeadsModal botId={builder.id} onClose={() => builder.openModal(null)} />
        )}
        {builder.activeModal === 'connect' && (
          <ConnectModal botId={builder.id} bot={builder.bot} setBot={builder.setBot} onClose={() => builder.openModal(null)} />
        )}
        {builder.activeModal === 'settings' && (
          <SettingsModal
            botId={builder.id}
            bot={builder.bot}
            setBot={builder.setBot}
            onClose={() => builder.openModal(null)}
            onDeleted={() => builder.navigate('/dashboard')}
          />
        )}
      </div>

      <MobileBuilderNotice />

      {emulatorOpen && (
        <EmulatorPanel
          nodes={builder.nodes}
          edges={builder.edges}
          forms={builder.forms}
          botName={builder.bot?.name}
          onClose={() => setEmulatorOpen(false)}
        />
      )}
    </div>
  )
}

export default function BuilderPage() {
  return (
    <ReactFlowProvider>
      <BuilderCanvas />
    </ReactFlowProvider>
  )
}
