'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, extractText } from '@/lib/aiAgent'
import { getDocuments, uploadAndTrainDocument, deleteDocuments, crawlWebsite } from '@/lib/ragKnowledgeBase'
import type { RAGDocument } from '@/lib/ragKnowledgeBase'
import parseLLMJson from '@/lib/jsonParser'
import { cn, generateUUID } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import {
  FiMessageSquare,
  FiDatabase,
  FiSettings,
  FiPhone,
  FiSearch,
  FiSend,
  FiRefreshCw,
  FiUpload,
  FiTrash2,
  FiShield,
  FiMic,
  FiMicOff,
  FiPhoneCall,
  FiPhoneOff,
  FiMessageCircle,
  FiSmartphone,
  FiGlobe,
  FiChevronRight,
  FiFile,
  FiX,
  FiCheck,
  FiAlertCircle,
  FiInfo,
  FiUser,
  FiActivity,
  FiZap,
  FiLoader,
} from 'react-icons/fi'

// ============================================================
// CONSTANTS
// ============================================================
const AGENT_ID = '699f2423d0323866e4581dd5'
const RAG_ID = '699f2405a098de59fa401aa8'

const THEME_VARS = {
  '--background': '30 8% 6%',
  '--foreground': '30 10% 90%',
  '--card': '30 6% 9%',
  '--card-foreground': '30 10% 90%',
  '--primary': '40 50% 55%',
  '--primary-foreground': '30 8% 6%',
  '--secondary': '30 5% 14%',
  '--secondary-foreground': '30 10% 90%',
  '--accent': '40 60% 60%',
  '--accent-foreground': '30 8% 6%',
  '--muted': '30 5% 18%',
  '--muted-foreground': '30 8% 55%',
  '--border': '30 6% 20%',
  '--input': '30 5% 25%',
  '--ring': '40 50% 55%',
  '--destructive': '0 50% 50%',
  '--destructive-foreground': '30 10% 90%',
  '--radius': '0rem',
} as React.CSSProperties

// ============================================================
// TYPES
// ============================================================
interface AgentResponse {
  message?: string
  topic_detected?: string
  confidence?: string
  suggested_followup?: string
  guardrail_triggered?: boolean
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  text: string
  timestamp: string
  topic?: string
  confidence?: string
  guardrailTriggered?: boolean
  suggestedFollowup?: string
}

interface Conversation {
  id: string
  contactName: string
  channel: 'whatsapp' | 'phone' | 'text'
  lastMessage: string
  timestamp: string
  messages: ChatMessage[]
  sessionId: string
  unread?: boolean
}

interface StatusMessage {
  text: string
  type: 'success' | 'error' | 'info'
}

interface TranscriptEntry {
  role: string
  text: string
}

// ============================================================
// MOCK DATA
// ============================================================
function createMockConversations(): Conversation[] {
  return [
    {
      id: '1',
      contactName: 'Rahul Sharma',
      channel: 'whatsapp',
      lastMessage: 'Hey, I saw your portfolio. What tech stack do you work with?',
      timestamp: '2 min ago',
      sessionId: generateUUID(),
      unread: true,
      messages: [
        {
          id: 'm1',
          role: 'user',
          text: 'Hey, I saw your portfolio. What tech stack do you work with?',
          timestamp: '2 min ago',
        },
        {
          id: 'm2',
          role: 'agent',
          text: 'Thank you for reaching out, Rahul. Neetesh works extensively with Python, TypeScript, React, Next.js, and various AI/ML frameworks. His expertise spans full-stack development with a strong focus on building AI-powered applications.',
          timestamp: '2 min ago',
          topic: 'skills',
          confidence: 'high',
          suggestedFollowup: 'Would you like to know about any specific projects built with these technologies?',
        },
      ],
    },
    {
      id: '2',
      contactName: 'Priya Patel',
      channel: 'phone',
      lastMessage: 'Called about a potential collaboration opportunity',
      timestamp: '15 min ago',
      sessionId: generateUUID(),
      messages: [
        {
          id: 'm3',
          role: 'user',
          text: 'Called about a potential collaboration opportunity',
          timestamp: '15 min ago',
        },
        {
          id: 'm4',
          role: 'agent',
          text: 'Neetesh is always open to meaningful collaborations, especially in AI/ML and full-stack development. He has experience working with cross-functional teams and can bring both technical depth and creative problem-solving to the table.',
          timestamp: '14 min ago',
          topic: 'general',
          confidence: 'high',
          suggestedFollowup: 'What kind of collaboration did you have in mind?',
        },
      ],
    },
    {
      id: '3',
      contactName: 'Alex Chen',
      channel: 'text',
      lastMessage: 'Interested in your AI/ML projects. Can we chat?',
      timestamp: '1 hr ago',
      sessionId: generateUUID(),
      messages: [
        {
          id: 'm5',
          role: 'user',
          text: 'Interested in your AI/ML projects. Can we chat?',
          timestamp: '1 hr ago',
        },
        {
          id: 'm6',
          role: 'agent',
          text: 'Absolutely, Neetesh would love to discuss his AI/ML work. He has built several projects leveraging large language models, computer vision, and natural language processing. His portfolio at neetesh.tech showcases some of these projects in detail.',
          timestamp: '59 min ago',
          topic: 'projects',
          confidence: 'high',
          suggestedFollowup: 'Which area of AI/ML interests you the most?',
        },
      ],
    },
    {
      id: '4',
      contactName: 'Sarah Williams',
      channel: 'whatsapp',
      lastMessage: 'Hi! I found your profile on LinkedIn. What are you working on?',
      timestamp: '3 hr ago',
      sessionId: generateUUID(),
      messages: [
        {
          id: 'm7',
          role: 'user',
          text: 'Hi! I found your profile on LinkedIn. What are you working on?',
          timestamp: '3 hr ago',
        },
        {
          id: 'm8',
          role: 'agent',
          text: 'Great to hear from you, Sarah! Neetesh is currently focused on building intelligent AI applications that bridge the gap between cutting-edge research and practical business solutions. He is passionate about making AI accessible and useful for real-world problems.',
          timestamp: '3 hr ago',
          topic: 'experience',
          confidence: 'high',
          suggestedFollowup: 'Would you like to know more about his current projects or professional background?',
        },
      ],
    },
  ]
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
function getChannelIcon(channel: string) {
  switch (channel) {
    case 'whatsapp':
      return <FiMessageCircle className="w-3.5 h-3.5" />
    case 'phone':
      return <FiPhone className="w-3.5 h-3.5" />
    case 'text':
      return <FiSmartphone className="w-3.5 h-3.5" />
    default:
      return <FiMessageSquare className="w-3.5 h-3.5" />
  }
}

function getChannelLabel(channel: string) {
  switch (channel) {
    case 'whatsapp':
      return 'WhatsApp'
    case 'phone':
      return 'Phone'
    case 'text':
      return 'Text'
    default:
      return 'Unknown'
  }
}

function getConfidenceColor(confidence?: string) {
  switch (confidence) {
    case 'high':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    case 'medium':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
    case 'low':
      return 'bg-red-500/20 text-red-400 border-red-500/30'
    default:
      return 'bg-muted text-muted-foreground border-border'
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-serif font-medium text-sm mt-3 mb-1 tracking-wide">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-serif font-medium text-base mt-3 mb-1 tracking-wide">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-serif font-medium text-lg mt-4 mb-2 tracking-wide">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-medium">{part}</strong> : part
  )
}

// ============================================================
// ERROR BOUNDARY
// ============================================================
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-serif font-medium mb-2 tracking-wide">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-6 py-2 bg-primary text-primary-foreground text-sm font-serif tracking-widest uppercase"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// INLINE STATUS BANNER
// ============================================================
function StatusBanner({ status, onDismiss }: { status: StatusMessage | null; onDismiss: () => void }) {
  if (!status) return null
  return (
    <div className={cn(
      'px-4 py-3 text-xs font-serif tracking-wide flex items-center gap-2 border',
      status.type === 'error' ? 'bg-destructive/10 text-destructive border-destructive/20' :
      status.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
      'bg-primary/10 text-primary border-primary/20'
    )}>
      {status.type === 'error' ? <FiAlertCircle className="w-3.5 h-3.5 shrink-0" /> :
       status.type === 'success' ? <FiCheck className="w-3.5 h-3.5 shrink-0" /> :
       <FiInfo className="w-3.5 h-3.5 shrink-0" />}
      <span>{status.text}</span>
      <button onClick={onDismiss} className="ml-auto shrink-0">
        <FiX className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

// ============================================================
// SIDEBAR COMPONENT
// ============================================================
function AppSidebar({
  activeSection,
  onSectionChange,
}: {
  activeSection: string
  onSectionChange: (section: string) => void
}) {
  const navItems = [
    { id: 'conversations', label: 'Conversations', icon: FiMessageSquare },
    { id: 'knowledge', label: 'Knowledge Base', icon: FiDatabase },
    { id: 'settings', label: 'Settings', icon: FiSettings },
  ]

  return (
    <div className="w-[280px] min-w-[280px] min-h-screen border-r border-border bg-card flex flex-col">
      <div className="p-8 border-b border-border">
        <h1 className="font-serif text-2xl tracking-[0.15em] font-light">
          <span className="text-primary">Neetesh</span>{' '}
          <span className="text-foreground">AI</span>
        </h1>
        <p className="text-muted-foreground text-xs tracking-[0.2em] uppercase mt-1.5 font-serif">
          Personal Digital Representative
        </p>
      </div>

      <nav className="flex-1 py-6 px-4 space-y-1">
        {navItems.map((item) => {
          const isActive = activeSection === item.id
          return (
            <button
              key={item.id}
              onClick={() => onSectionChange(item.id)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-3 text-sm font-serif tracking-[0.1em] uppercase transition-all duration-200',
                isActive
                  ? 'text-primary bg-primary/10 border-l-2 border-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50 border-l-2 border-transparent'
              )}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          )
        })}
      </nav>

      <div className="p-6 border-t border-border">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 bg-emerald-500 animate-pulse" />
          <span className="text-xs text-muted-foreground font-serif tracking-[0.1em] uppercase">
            Agent Online
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <FiActivity className="w-3 h-3 text-muted-foreground" />
          <span className="text-xs text-muted-foreground font-serif">
            ID: {AGENT_ID.slice(0, 12)}...
          </span>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CONVERSATIONS SECTION
// ============================================================
function ConversationsSection({ useSampleData }: { useSampleData: boolean }) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [messageInput, setMessageInput] = useState('')
  const [sending, setSending] = useState(false)
  const [channelFilter, setChannelFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (useSampleData) {
      setConversations(createMockConversations())
      setActiveConversationId('1')
    } else {
      setConversations([])
      setActiveConversationId(null)
    }
  }, [useSampleData])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [conversations, activeConversationId])

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null

  const filteredConversations = conversations.filter((c) => {
    const matchesChannel = channelFilter === 'all' || c.channel === channelFilter
    const matchesSearch =
      !searchTerm ||
      c.contactName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesChannel && matchesSearch
  })

  const handleSendMessage = async () => {
    if (!messageInput.trim() || sending) return
    const currentInput = messageInput

    let conv = activeConversation
    if (!conv) {
      const newConv: Conversation = {
        id: generateUUID(),
        contactName: 'New Contact',
        channel: 'text',
        lastMessage: currentInput,
        timestamp: 'Just now',
        sessionId: generateUUID(),
        messages: [],
      }
      setConversations((prev) => [newConv, ...prev])
      setActiveConversationId(newConv.id)
      conv = newConv
    }

    const convId = conv.id

    const userMsg: ChatMessage = {
      id: generateUUID(),
      role: 'user',
      text: currentInput,
      timestamp: 'Just now',
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? { ...c, messages: [...c.messages, userMsg], lastMessage: currentInput, timestamp: 'Just now' }
          : c
      )
    )
    setMessageInput('')
    setSending(true)
    setActiveAgentId(AGENT_ID)
    setStatusMessage(null)

    try {
      const sessionId = conv.sessionId
      const result = await callAIAgent(currentInput, AGENT_ID, { session_id: sessionId })

      if (result.success) {
        const parsed: AgentResponse = parseLLMJson(result?.response?.result) ?? {}
        const messageText =
          parsed?.message ||
          result?.response?.result?.message ||
          result?.response?.message ||
          extractText(result.response) ||
          'No response received.'

        const agentMsg: ChatMessage = {
          id: generateUUID(),
          role: 'agent',
          text: messageText,
          timestamp: 'Just now',
          topic: parsed?.topic_detected,
          confidence: parsed?.confidence,
          guardrailTriggered: parsed?.guardrail_triggered ?? false,
          suggestedFollowup: parsed?.suggested_followup,
        }

        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? { ...c, messages: [...c.messages, agentMsg], lastMessage: messageText.slice(0, 80) }
              : c
          )
        )
      } else {
        setStatusMessage({ text: result.error || 'Failed to get response', type: 'error' })
      }
    } catch {
      setStatusMessage({ text: 'Network error. Please try again.', type: 'error' })
    }

    setSending(false)
    setActiveAgentId(null)
  }

  const handleFollowupClick = (text: string) => {
    setMessageInput(text)
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      {/* Conversation List */}
      <div className="w-[30%] min-w-[280px] border-r border-border flex flex-col">
        <div className="p-4 border-b border-border">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search conversations..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-secondary border-border font-serif text-sm tracking-wide"
            />
          </div>
        </div>

        <div className="px-4 py-3 border-b border-border flex gap-2 flex-wrap">
          {[
            { key: 'all', label: 'All', icon: FiMessageSquare },
            { key: 'whatsapp', label: 'WhatsApp', icon: FiMessageCircle },
            { key: 'phone', label: 'Calls', icon: FiPhone },
            { key: 'text', label: 'Text', icon: FiSmartphone },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setChannelFilter(f.key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-serif tracking-[0.1em] uppercase transition-all',
                channelFilter === f.key
                  ? 'bg-primary/15 text-primary border border-primary/30'
                  : 'text-muted-foreground border border-border hover:text-foreground hover:border-muted-foreground'
              )}
            >
              <f.icon className="w-3 h-3" />
              {f.label}
            </button>
          ))}
        </div>

        <ScrollArea className="flex-1">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center">
              <FiMessageSquare className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground font-serif tracking-wide">
                No conversations yet
              </p>
              <p className="text-xs text-muted-foreground/50 mt-1 font-serif">
                Share your number to get started
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => setActiveConversationId(conv.id)}
                className={cn(
                  'w-full text-left p-4 border-b border-border transition-all duration-200',
                  activeConversationId === conv.id
                    ? 'bg-primary/5 border-l-2 border-l-primary'
                    : 'hover:bg-secondary/50 border-l-2 border-l-transparent'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-serif text-sm tracking-wide text-foreground font-light">
                        {conv.contactName}
                      </span>
                      {conv.unread && <div className="w-1.5 h-1.5 bg-primary" />}
                    </div>
                    <p className="text-xs text-muted-foreground truncate leading-relaxed font-serif">
                      {conv.lastMessage}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="text-[10px] text-muted-foreground font-serif tracking-wide">
                      {conv.timestamp}
                    </span>
                    <span className={cn(
                      'flex items-center gap-1 px-1.5 py-0.5 text-[10px] uppercase tracking-wider font-serif border',
                      conv.channel === 'whatsapp' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' :
                      conv.channel === 'phone' ? 'text-blue-400 border-blue-500/30 bg-blue-500/10' :
                      'text-violet-400 border-violet-500/30 bg-violet-500/10'
                    )}>
                      {getChannelIcon(conv.channel)}
                      {getChannelLabel(conv.channel)}
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}
        </ScrollArea>
      </div>

      {/* Active Thread */}
      <div className="flex-1 flex flex-col">
        {activeConversation ? (
          <>
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-secondary flex items-center justify-center border border-border">
                  <FiUser className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-serif text-sm tracking-wide font-light text-foreground">
                    {activeConversation.contactName}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase">
                      via {getChannelLabel(activeConversation.channel)}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-serif">
                      {activeConversation.timestamp}
                    </span>
                  </div>
                </div>
              </div>
              {activeAgentId && (
                <div className="flex items-center gap-2">
                  <FiLoader className="w-3 h-3 text-primary animate-spin" />
                  <span className="text-[10px] text-primary font-serif tracking-wider uppercase">
                    Agent Processing
                  </span>
                </div>
              )}
            </div>

            <ScrollArea className="flex-1 px-6 py-4">
              <div className="space-y-4 max-w-3xl mx-auto">
                {Array.isArray(activeConversation.messages) &&
                  activeConversation.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}
                    >
                      <div className={cn(
                        'max-w-[75%] p-4',
                        msg.role === 'user'
                          ? 'bg-primary/10 border border-primary/20'
                          : 'bg-secondary border border-border'
                      )}>
                        <div className="text-sm leading-[1.8] font-serif font-light">
                          {renderMarkdown(msg.text)}
                        </div>

                        <div className="flex items-center gap-2 mt-3 flex-wrap">
                          <span className="text-[10px] text-muted-foreground font-serif">
                            {msg.timestamp}
                          </span>

                          {msg.topic && (
                            <span className="px-2 py-0.5 text-[10px] bg-primary/10 text-primary border border-primary/20 font-serif tracking-wider uppercase">
                              {msg.topic}
                            </span>
                          )}

                          {msg.confidence && (
                            <span className={cn(
                              'px-2 py-0.5 text-[10px] font-serif tracking-wider uppercase border',
                              getConfidenceColor(msg.confidence)
                            )}>
                              {msg.confidence}
                            </span>
                          )}

                          {msg.guardrailTriggered && (
                            <span className="flex items-center gap-1 px-2 py-0.5 text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 font-serif tracking-wider uppercase">
                              <FiShield className="w-3 h-3" />
                              Guardrail
                            </span>
                          )}
                        </div>

                        {msg.suggestedFollowup && (
                          <button
                            onClick={() => handleFollowupClick(msg.suggestedFollowup!)}
                            className="mt-3 w-full text-left px-3 py-2 border border-primary/20 bg-primary/5 text-primary text-xs font-serif tracking-wide hover:bg-primary/10 transition-all flex items-center gap-2"
                          >
                            <FiChevronRight className="w-3 h-3 shrink-0" />
                            <span className="leading-relaxed">{msg.suggestedFollowup}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                {sending && (
                  <div className="flex justify-start">
                    <div className="bg-secondary border border-border p-4 max-w-[75%]">
                      <div className="flex items-center gap-3">
                        <FiLoader className="w-4 h-4 text-primary animate-spin" />
                        <span className="text-sm text-muted-foreground font-serif tracking-wide">
                          Composing response...
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            <StatusBanner status={statusMessage} onDismiss={() => setStatusMessage(null)} />

            <div className="p-4 border-t border-border">
              <div className="flex gap-3 max-w-3xl mx-auto">
                <Input
                  placeholder="Type a message..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSendMessage()
                    }
                  }}
                  disabled={sending}
                  className="flex-1 bg-secondary border-border font-serif text-sm tracking-wide"
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={!messageInput.trim() || sending}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 px-6 font-serif tracking-widest uppercase text-xs"
                >
                  {sending ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiSend className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <FiMessageSquare className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
              <h3 className="font-serif text-lg tracking-wide text-muted-foreground font-light">
                Select a conversation
              </h3>
              <p className="text-xs text-muted-foreground/50 mt-2 font-serif tracking-wide">
                Choose a thread from the left panel to view messages
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================
// KNOWLEDGE BASE SECTION
// ============================================================
function KnowledgeBaseSection() {
  const [documents, setDocuments] = useState<RAGDocument[]>([])
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [lastSynced, setLastSynced] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchDocs = useCallback(async () => {
    setLoading(true)
    try {
      const result = await getDocuments(RAG_ID)
      if (result.success && Array.isArray(result.documents)) {
        setDocuments(result.documents)
      }
    } catch {
      setStatusMessage({ text: 'Failed to load documents', type: 'error' })
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchDocs()
  }, [fetchDocs])

  const handleResync = async () => {
    setSyncing(true)
    setStatusMessage({ text: 'Crawling website...', type: 'info' })
    try {
      const result = await crawlWebsite(RAG_ID, 'https://www.neetesh.tech')
      if (result.success) {
        setLastSynced(new Date().toLocaleString())
        setStatusMessage({ text: 'Website synced successfully', type: 'success' })
        await fetchDocs()
      } else {
        setStatusMessage({ text: result.error || 'Sync failed', type: 'error' })
      }
    } catch {
      setStatusMessage({ text: 'Network error during sync', type: 'error' })
    }
    setSyncing(false)
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setStatusMessage({ text: `Uploading ${file.name}...`, type: 'info' })
    try {
      const result = await uploadAndTrainDocument(RAG_ID, file)
      if (result.success) {
        setStatusMessage({ text: `${file.name} uploaded and trained successfully`, type: 'success' })
        await fetchDocs()
      } else {
        setStatusMessage({ text: result.error || 'Upload failed', type: 'error' })
      }
    } catch {
      setStatusMessage({ text: 'Network error during upload', type: 'error' })
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDelete = async (fileName: string) => {
    setDeleting(fileName)
    try {
      const result = await deleteDocuments(RAG_ID, [fileName])
      if (result.success) {
        setDocuments((prev) => prev.filter((d) => d.fileName !== fileName))
        setStatusMessage({ text: `${fileName} deleted`, type: 'success' })
      } else {
        setStatusMessage({ text: result.error || 'Delete failed', type: 'error' })
      }
    } catch {
      setStatusMessage({ text: 'Network error during delete', type: 'error' })
    }
    setDeleting(null)
  }

  const contentSections = [
    { label: 'Bio', icon: FiUser, desc: 'Personal biography and introduction' },
    { label: 'Skills', icon: FiZap, desc: 'Technical skills and competencies' },
    { label: 'Projects', icon: FiGlobe, desc: 'Portfolio projects and case studies' },
    { label: 'Experience', icon: FiActivity, desc: 'Professional experience and achievements' },
  ]

  return (
    <ScrollArea className="h-[calc(100vh-3.5rem)]">
      <div className="p-8 max-w-4xl mx-auto space-y-8">
        <div>
          <h2 className="font-serif text-xl tracking-[0.15em] font-light text-foreground">
            Knowledge Base
          </h2>
          <p className="text-xs text-muted-foreground font-serif tracking-wide mt-1">
            Manage the content that powers your digital representative
          </p>
        </div>

        <StatusBanner status={statusMessage} onDismiss={() => setStatusMessage(null)} />

        {/* Website Sync */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiGlobe className="w-4 h-4 text-primary" />
              Website Source
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase block">
                  Source URL
                </span>
                <p className="text-sm text-foreground font-serif">www.neetesh.tech</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase block">
                  Last Synced
                </span>
                <p className="text-sm text-foreground font-serif">
                  {lastSynced || 'Not synced yet'}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase block">
                  Status
                </span>
                <div className="flex items-center gap-2">
                  <div className={cn('w-2 h-2', syncing ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500')} />
                  <span className="text-sm text-foreground font-serif">
                    {syncing ? 'Syncing...' : 'Active'}
                  </span>
                </div>
              </div>
            </div>
            <Separator className="bg-border" />
            <Button
              onClick={handleResync}
              disabled={syncing}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-serif tracking-widest uppercase text-xs px-6 rounded-none"
            >
              {syncing ? (
                <FiRefreshCw className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <FiRefreshCw className="w-4 h-4 mr-2" />
              )}
              Re-sync Website
            </Button>
          </CardContent>
        </Card>

        {/* Upload */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiUpload className="w-4 h-4 text-primary" />
              Upload Documents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              onClick={() => !uploading && fileInputRef.current?.click()}
              className="border-2 border-dashed border-border hover:border-primary/50 p-8 text-center cursor-pointer transition-colors"
            >
              {uploading ? (
                <div className="flex flex-col items-center gap-3">
                  <FiLoader className="w-8 h-8 text-primary animate-spin" />
                  <p className="text-sm text-muted-foreground font-serif tracking-wide">
                    Processing document...
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <FiUpload className="w-8 h-8 text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground font-serif tracking-wide">
                    Click to upload PDF, DOCX, or TXT files
                  </p>
                  <p className="text-[10px] text-muted-foreground/50 font-serif tracking-wider uppercase">
                    Documents will be processed and added to knowledge base
                  </p>
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleUpload}
              className="hidden"
            />
          </CardContent>
        </Card>

        {/* Document List */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiFile className="w-4 h-4 text-primary" />
                Documents
              </div>
              <span className="text-muted-foreground text-[10px] tracking-wider font-light">
                {documents.length} document{documents.length !== 1 ? 's' : ''}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full bg-secondary" />
                ))}
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-8">
                <FiDatabase className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground font-serif tracking-wide">
                  No documents uploaded yet
                </p>
                <p className="text-xs text-muted-foreground/50 mt-1 font-serif">
                  Upload documents or sync your website to populate the knowledge base
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {documents.map((doc, idx) => (
                  <div
                    key={doc.id || idx}
                    className="flex items-center justify-between p-3 border border-border hover:bg-secondary/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FiFile className="w-4 h-4 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-serif tracking-wide truncate text-foreground">
                          {doc.fileName}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase">
                            {doc.fileType?.toUpperCase?.() || 'N/A'}
                          </span>
                          {doc.status && (
                            <span className={cn(
                              'text-[10px] font-serif tracking-wider uppercase px-1.5 py-0.5 border',
                              doc.status === 'active' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' :
                              doc.status === 'processing' ? 'text-amber-400 border-amber-500/30 bg-amber-500/10' :
                              'text-destructive border-destructive/30 bg-destructive/10'
                            )}>
                              {doc.status}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(doc.fileName)}
                      disabled={deleting === doc.fileName}
                      className="text-muted-foreground hover:text-destructive shrink-0 rounded-none"
                    >
                      {deleting === doc.fileName ? (
                        <FiLoader className="w-4 h-4 animate-spin" />
                      ) : (
                        <FiTrash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Content Categories */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiDatabase className="w-4 h-4 text-primary" />
              Content Categories
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {contentSections.map((section) => (
                <div
                  key={section.label}
                  className="p-4 border border-border hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <section.icon className="w-4 h-4 text-primary" />
                    <span className="font-serif text-sm tracking-[0.1em] uppercase font-light">
                      {section.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground font-serif leading-relaxed">
                    {section.desc}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  )
}

// ============================================================
// SETTINGS SECTION
// ============================================================
function SettingsSection() {
  const [toneValue, setToneValue] = useState([50])
  const [responseLength, setResponseLength] = useState('balanced')
  const [guardrails, setGuardrails] = useState({
    sensitive: true,
    political: true,
    religious: true,
    controversial: true,
  })
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null)

  // Voice Call State
  const [callStatus, setCallStatus] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle')
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [callDuration, setCallDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const nextPlayTimeRef = useRef<number>(0)
  const streamRef = useRef<MediaStream | null>(null)
  const callTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isMutedRef = useRef(false)
  const transcriptEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcript])

  useEffect(() => {
    return () => {
      if (callTimerRef.current) clearInterval(callTimerRef.current)
      wsRef.current?.close()
      audioContextRef.current?.close()
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const startVoiceCall = async () => {
    setCallStatus('connecting')
    setTranscript([])
    setCallDuration(0)
    setStatusMessage(null)

    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: AGENT_ID }),
      })
      const data = await res.json()

      if (!data.wsUrl) {
        setStatusMessage({ text: 'Failed to initialize voice session', type: 'error' })
        setCallStatus('idle')
        return
      }

      const sampleRate = data.audioConfig?.sampleRate || 24000
      const audioCtx = new AudioContext({ sampleRate })
      audioContextRef.current = audioCtx
      nextPlayTimeRef.current = audioCtx.currentTime

      const ws = new WebSocket(data.wsUrl)
      wsRef.current = ws

      const silentGain = audioCtx.createGain()
      silentGain.gain.value = 0
      silentGain.connect(audioCtx.destination)

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const source = audioCtx.createMediaStreamSource(stream)
      const processor = audioCtx.createScriptProcessor(4096, 1, 1)

      processor.onaudioprocess = (e) => {
        if (isMutedRef.current) return
        const inputData = e.inputBuffer.getChannelData(0)
        const pcm16 = new Int16Array(inputData.length)
        for (let i = 0; i < inputData.length; i++) {
          pcm16[i] = Math.max(-32768, Math.min(32767, Math.floor(inputData[i] * 32768)))
        }
        const base64 = btoa(String.fromCharCode(...new Uint8Array(pcm16.buffer)))
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'audio', audio: base64, sampleRate }))
        }
      }

      source.connect(processor)
      processor.connect(silentGain)

      ws.onopen = () => {
        setCallStatus('active')
        callTimerRef.current = setInterval(() => {
          setCallDuration((prev) => prev + 1)
        }, 1000)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === 'audio' && msg.audio) {
            const binaryStr = atob(msg.audio)
            const bytes = new Uint8Array(binaryStr.length)
            for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i)
            const pcm16Data = new Int16Array(bytes.buffer)
            const float32 = new Float32Array(pcm16Data.length)
            for (let i = 0; i < pcm16Data.length; i++) float32[i] = pcm16Data[i] / 32768

            const buffer = audioCtx.createBuffer(1, float32.length, sampleRate)
            buffer.copyToChannel(float32, 0)
            const src = audioCtx.createBufferSource()
            src.buffer = buffer
            src.connect(audioCtx.destination)

            const now = audioCtx.currentTime
            const startTime = Math.max(now, nextPlayTimeRef.current)
            src.start(startTime)
            nextPlayTimeRef.current = startTime + buffer.duration
          } else if (msg.type === 'transcript') {
            setTranscript((prev) => [
              ...prev,
              { role: msg.role || 'agent', text: msg.text || msg.transcript || '' },
            ])
          } else if (msg.type === 'error') {
            setStatusMessage({ text: 'Voice error: ' + (msg.message || 'Unknown'), type: 'error' })
          }
        } catch {
          // ignore non-JSON messages
        }
      }

      ws.onclose = () => {
        setCallStatus('ended')
        if (callTimerRef.current) clearInterval(callTimerRef.current)
        stream.getTracks().forEach((t) => t.stop())
      }

      ws.onerror = () => {
        setStatusMessage({ text: 'Voice connection error', type: 'error' })
        setCallStatus('idle')
        if (callTimerRef.current) clearInterval(callTimerRef.current)
        stream.getTracks().forEach((t) => t.stop())
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unknown error'
      setStatusMessage({ text: 'Failed to start voice call: ' + errMsg, type: 'error' })
      setCallStatus('idle')
    }
  }

  const endVoiceCall = () => {
    wsRef.current?.close()
    audioContextRef.current?.close()
    streamRef.current?.getTracks().forEach((t) => t.stop())
    if (callTimerRef.current) clearInterval(callTimerRef.current)
    nextPlayTimeRef.current = 0
    setCallStatus('ended')
  }

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const channels = [
    { name: 'WhatsApp', icon: FiMessageCircle, status: 'Connected', connected: true },
    { name: 'Phone', icon: FiPhone, status: 'Setup Required', connected: false },
    { name: 'Text / SMS', icon: FiSmartphone, status: 'Setup Required', connected: false },
  ]

  const guardrailItems = [
    { key: 'sensitive' as const, label: 'Avoid Sensitive Topics', desc: 'Prevents discussion of personal or sensitive matters' },
    { key: 'political' as const, label: 'Avoid Political Opinions', desc: 'Maintains neutrality on political subjects' },
    { key: 'religious' as const, label: 'Avoid Religious Discussions', desc: 'Steers clear of religious topics and beliefs' },
    { key: 'controversial' as const, label: 'Avoid Controversial Statements', desc: 'Prevents potentially divisive or controversial remarks' },
  ]

  return (
    <ScrollArea className="h-[calc(100vh-3.5rem)]">
      <div className="p-8 max-w-4xl mx-auto space-y-8">
        <div>
          <h2 className="font-serif text-xl tracking-[0.15em] font-light text-foreground">
            Agent Settings
          </h2>
          <p className="text-xs text-muted-foreground font-serif tracking-wide mt-1">
            Configure your digital representative
          </p>
        </div>

        <StatusBanner status={statusMessage} onDismiss={() => setStatusMessage(null)} />

        {/* Voice Agent */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiPhoneCall className="w-4 h-4 text-primary" />
              Voice Agent
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4 flex-wrap">
              {callStatus === 'idle' || callStatus === 'ended' ? (
                <Button
                  onClick={startVoiceCall}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-serif tracking-widest uppercase text-xs px-8 rounded-none"
                >
                  <FiPhoneCall className="w-4 h-4 mr-2" />
                  Start Voice Call
                </Button>
              ) : callStatus === 'connecting' ? (
                <Button disabled className="font-serif tracking-widest uppercase text-xs px-8 bg-secondary text-muted-foreground rounded-none">
                  <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                  Connecting...
                </Button>
              ) : (
                <>
                  <Button
                    onClick={endVoiceCall}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-serif tracking-widest uppercase text-xs px-8 rounded-none"
                  >
                    <FiPhoneOff className="w-4 h-4 mr-2" />
                    End Call
                  </Button>
                  <Button
                    onClick={() => setIsMuted(!isMuted)}
                    variant="outline"
                    className="font-serif tracking-widest uppercase text-xs border-border rounded-none"
                  >
                    {isMuted ? (
                      <><FiMicOff className="w-4 h-4 mr-2 text-destructive" />Unmute</>
                    ) : (
                      <><FiMic className="w-4 h-4 mr-2 text-primary" />Mute</>
                    )}
                  </Button>
                </>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <div className={cn(
                  'w-2 h-2',
                  callStatus === 'idle' ? 'bg-muted-foreground' :
                  callStatus === 'connecting' ? 'bg-amber-400 animate-pulse' :
                  callStatus === 'active' ? 'bg-emerald-500 animate-pulse' :
                  'bg-muted-foreground'
                )} />
                <span className="text-xs text-muted-foreground font-serif tracking-wider uppercase">
                  {callStatus === 'idle' ? 'Ready' :
                   callStatus === 'connecting' ? 'Connecting' :
                   callStatus === 'active' ? 'Active' :
                   'Call Ended'}
                </span>
                {callStatus === 'active' && (
                  <span className="text-xs text-primary font-serif ml-2 tabular-nums">
                    {formatDuration(callDuration)}
                  </span>
                )}
              </div>
            </div>

            {(callStatus === 'active' || callStatus === 'ended') && transcript.length > 0 && (
              <>
                <Separator className="bg-border" />
                <div>
                  <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase mb-2 block">
                    Live Transcript
                  </span>
                  <ScrollArea className="h-48 border border-border p-3">
                    <div className="space-y-3">
                      {transcript.map((entry, idx) => (
                        <div key={idx} className={cn(
                          'text-sm font-serif leading-relaxed',
                          entry.role === 'agent' ? 'text-primary' : 'text-foreground'
                        )}>
                          <span className="text-[10px] text-muted-foreground tracking-wider uppercase mr-2">
                            {entry.role === 'agent' ? 'Neetesh AI' : 'Caller'}:
                          </span>
                          {entry.text}
                        </div>
                      ))}
                      <div ref={transcriptEndRef} />
                    </div>
                  </ScrollArea>
                </div>
              </>
            )}

            {callStatus === 'active' && transcript.length === 0 && (
              <>
                <Separator className="bg-border" />
                <div className="text-center py-4">
                  <FiMic className="w-6 h-6 text-primary mx-auto mb-2 animate-pulse" />
                  <p className="text-xs text-muted-foreground font-serif tracking-wide">
                    Listening... Start speaking to see the transcript
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Agent Personality */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiUser className="w-4 h-4 text-primary" />
              Agent Personality
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              readOnly
              value="Acts as Neetesh's personal digital representative across all communication channels. Answers questions about background, skills, projects, experience, and professional interests using website content. Maintains a warm, professional networking tone. Strictly avoids sensitive topics, political opinions, and controversial statements. Builds rapport and facilitates genuine connections."
              className="bg-secondary border-border font-serif text-sm tracking-wide leading-[1.8] min-h-[120px] resize-none rounded-none"
            />
            <p className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase">
              Agent instructions are read-only. Contact the administrator to modify.
            </p>
          </CardContent>
        </Card>

        {/* Guardrails */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiShield className="w-4 h-4 text-primary" />
              Guardrails
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {guardrailItems.map((item) => (
              <div key={item.key} className="flex items-center justify-between p-3 border border-border">
                <div>
                  <p className="text-sm font-serif tracking-wide font-light">{item.label}</p>
                  <p className="text-[10px] text-muted-foreground font-serif tracking-wide mt-0.5">
                    {item.desc}
                  </p>
                </div>
                <Switch
                  checked={guardrails[item.key]}
                  onCheckedChange={(checked) =>
                    setGuardrails((prev) => ({ ...prev, [item.key]: checked }))
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Response Style */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiZap className="w-4 h-4 text-primary" />
              Response Style
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase">
                  Formal
                </span>
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase">
                  Casual
                </span>
              </div>
              <Slider value={toneValue} onValueChange={setToneValue} max={100} step={1} className="w-full" />
            </div>

            <Separator className="bg-border" />

            <div className="space-y-3">
              <Label className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase">
                Response Length
              </Label>
              <div className="flex gap-3">
                {['concise', 'balanced', 'detailed'].map((option) => (
                  <button
                    key={option}
                    onClick={() => setResponseLength(option)}
                    className={cn(
                      'flex-1 py-2.5 text-xs font-serif tracking-[0.1em] uppercase transition-all border',
                      responseLength === option
                        ? 'bg-primary/15 text-primary border-primary/30'
                        : 'text-muted-foreground border-border hover:text-foreground hover:border-muted-foreground'
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Channel Connections */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiGlobe className="w-4 h-4 text-primary" />
              Channel Connections
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {channels.map((ch) => (
                <div key={ch.name} className="flex items-center justify-between p-4 border border-border">
                  <div className="flex items-center gap-3">
                    <ch.icon className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-serif tracking-wide font-light">{ch.name}</p>
                      <p className="text-[10px] text-muted-foreground font-serif tracking-wide mt-0.5">
                        {ch.connected
                          ? 'Receiving and responding to messages'
                          : 'Configure integration in platform settings'}
                      </p>
                    </div>
                  </div>
                  <span className={cn(
                    'px-3 py-1 text-[10px] font-serif tracking-wider uppercase border shrink-0',
                    ch.connected
                      ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                      : 'text-muted-foreground border-border bg-secondary'
                  )}>
                    {ch.status}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Agent Info */}
        <Card className="bg-card border-border rounded-none">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-sm tracking-[0.1em] uppercase font-light flex items-center gap-2">
              <FiInfo className="w-4 h-4 text-primary" />
              Agent Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase block">
                  Agent Name
                </span>
                <p className="text-sm font-serif tracking-wide">Neetesh Representative Agent</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase block">
                  Agent ID
                </span>
                <p className="text-xs font-mono text-foreground">{AGENT_ID}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase block">
                  Knowledge Base ID
                </span>
                <p className="text-xs font-mono text-foreground">{RAG_ID}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase block">
                  Capabilities
                </span>
                <div className="flex gap-2">
                  <span className="px-2 py-0.5 text-[10px] text-primary border border-primary/30 bg-primary/10 font-serif tracking-wider uppercase">
                    Voice
                  </span>
                  <span className="px-2 py-0.5 text-[10px] text-primary border border-primary/30 bg-primary/10 font-serif tracking-wider uppercase">
                    Chat
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  )
}

// ============================================================
// MAIN PAGE
// ============================================================
export default function Page() {
  const [activeSection, setActiveSection] = useState('conversations')
  const [useSampleData, setUseSampleData] = useState(false)

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-serif">
        <div className="flex min-h-screen">
          <AppSidebar activeSection={activeSection} onSectionChange={setActiveSection} />

          <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
            {/* Top Bar */}
            <div className="h-14 min-h-[3.5rem] border-b border-border flex items-center justify-between px-6">
              <h2 className="font-serif text-sm tracking-[0.15em] uppercase font-light text-muted-foreground">
                {activeSection === 'conversations' && 'Conversations'}
                {activeSection === 'knowledge' && 'Knowledge Base'}
                {activeSection === 'settings' && 'Settings'}
              </h2>

              <div className="flex items-center gap-3">
                <Label className="text-[10px] text-muted-foreground font-serif tracking-wider uppercase cursor-pointer select-none">
                  Sample Data
                </Label>
                <Switch checked={useSampleData} onCheckedChange={setUseSampleData} />
              </div>
            </div>

            {/* Section Content */}
            <div className="flex-1 overflow-hidden">
              {activeSection === 'conversations' && (
                <ConversationsSection useSampleData={useSampleData} />
              )}
              {activeSection === 'knowledge' && <KnowledgeBaseSection />}
              {activeSection === 'settings' && <SettingsSection />}
            </div>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
