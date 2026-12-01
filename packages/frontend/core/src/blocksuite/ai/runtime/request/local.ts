import type {
  CopilotChatHistoryFragment,
  QueryChatSessionsInput,
  UpdateChatSessionInput,
} from '@affine/graphql';
import { Subject } from 'rxjs';

import {
  localCompletion,
  type ModelMessage,
} from '../../../../modules/ai-provider/endpoint';
import type {
  AIProviderSettingsService,
  LocalAISettings,
} from '../../../../modules/ai-provider/settings';
import type { ActionEventType } from '../../provider';
import type { AIActionId, AIActionOptions } from './action-definitions';
import type { AIRequestActionEvent, AIRequestRuntime } from './service';

const prompts: Partial<Record<AIActionId, string>> = {
  chat: 'Answer the user directly. Use Markdown when it helps.',
  summary: 'Summarize the text concisely and preserve the important facts.',
  improveWriting: 'Rewrite the text for clarity. Return the revised text only.',
  improveGrammar: 'Correct the grammar and return the corrected text only.',
  fixSpelling: 'Correct spelling and return the corrected text only.',
  makeLonger:
    'Expand the text without inventing facts. Return the expansion only.',
  makeShorter:
    'Shorten the text and retain its meaning. Return the result only.',
  createHeadings: 'Create useful Markdown headings for the text.',
  writeArticle: 'Write an article about the supplied topic.',
  writeTwitterPost:
    'Write a concise social media post about the supplied topic.',
  writePoem: 'Write a poem about the supplied topic.',
  writeOutline: 'Write a Markdown outline for the supplied topic.',
  writeBlogPost: 'Write a blog post about the supplied topic.',
  brainstorm: 'Brainstorm useful and varied ideas about the supplied topic.',
  findActions: 'Extract the action items explicitly supported by the text.',
  continueWriting:
    'Continue the supplied text in the same style. Return only the continuation.',
  explain: 'Explain the text clearly.',
  explainCode: 'Explain what the supplied code does.',
  checkCodeErrors:
    'Review the supplied code for bugs and explain your findings.',
  translate: 'Translate the supplied text. Return the translation only.',
  changeTone:
    'Rewrite the supplied text in the requested tone. Return the revised text only.',
};

type Session = CopilotChatHistoryFragment;
type ChatMessage = Session['messages'][number];
type SessionOptions = BlockSuitePresets.AICreateSessionOptions;

const sessionLimit = 50;
const messageLimit = 40;
const inputLimit = 96_000;
const sessionBuckets = new WeakMap<
  AIProviderSettingsService,
  { settings: LocalAISettings; sessions: Map<string, Session> }
>();

export class LocalAIRequest implements AIRequestRuntime {
  readonly local = true;
  readonly actionEvents$ = new Subject<AIRequestActionEvent>();
  private readonly sessions: Map<string, Session>;
  private lastAction?: AIRequestActionEvent;
  private lastEditorPrompt?: { id: AIActionId; input: string };

  constructor(
    private readonly service: AIProviderSettingsService,
    private readonly settings: LocalAISettings
  ) {
    const previous = sessionBuckets.get(service);
    this.sessions =
      previous?.settings === settings ? previous.sessions : new Map();
    sessionBuckets.set(service, { settings, sessions: this.sessions });
  }

  async waitForSelectedSources() {
    throw new Error(
      'Local AI accepts text submitted in the chat or editor action.'
    );
  }

  async activateEditor() {
    // Local requests use explicit text. They do not start a remote editor host.
  }

  getActiveEditorContext() {
    return undefined;
  }

  setActiveEditorFactory() {}

  isReady() {
    return true;
  }

  async createSessionWithHistory(options: SessionOptions) {
    const timestamp = new Date().toISOString();
    const session: Session = {
      sessionId: crypto.randomUUID(),
      workspaceId: options.workspaceId,
      docId: options.docId ?? null,
      parentSessionId: null,
      promptName: options.promptName,
      pinned: options.pinned ?? false,
      action: null,
      title: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      messages: [],
    };
    this.sessions.set(session.sessionId, session);
    if (this.sessions.size > sessionLimit) {
      const oldest = this.sessions.keys().next().value;
      if (oldest) this.sessions.delete(oldest);
    }
    return session;
  }

  async getSession(workspaceId: string, sessionId: string) {
    const session = this.sessions.get(sessionId);
    return session?.workspaceId === workspaceId ? session : null;
  }

  async getSessions(
    workspaceId: string,
    docId?: string,
    options?: QueryChatSessionsInput,
    signal?: AbortSignal
  ) {
    signal?.throwIfAborted();
    const all = [...this.sessions.values()]
      .filter(
        session =>
          session.workspaceId === workspaceId &&
          (docId === undefined || session.docId === docId) &&
          (options?.pinned == null || session.pinned === options.pinned) &&
          (options?.fork == null ||
            !!session.parentSessionId === options.fork) &&
          !options?.action
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const offset = options?.skip ?? 0;
    return all.slice(offset, offset + (options?.limit ?? all.length));
  }

  async getRecentSessions(
    workspaceId: string,
    limit?: number,
    offset?: number
  ) {
    return await this.getSessions(workspaceId, undefined, {
      limit,
      skip: offset,
    });
  }

  async updateSession(options: UpdateChatSessionInput) {
    const session = this.sessions.get(options.sessionId);
    if (session) {
      if (options.docId !== undefined) session.docId = options.docId;
      if (options.pinned != null) session.pinned = options.pinned;
      if (options.promptName != null) session.promptName = options.promptName;
    }
    return options.sessionId;
  }

  async cleanupSessions(input: {
    workspaceId: string;
    docId: string | undefined;
    sessionIds: string[];
  }) {
    const deleted: string[] = [];
    for (const id of input.sessionIds) {
      const session = await this.getSession(input.workspaceId, id);
      if (session && (!input.docId || input.docId === session.docId)) {
        this.sessions.delete(id);
        deleted.push(id);
      }
    }
    return deleted;
  }

  readonly histories: AIRequestRuntime['histories'] = {
    actions: async () => [],
    chats: async (workspaceId, sessionId) => {
      const session = await this.getSession(workspaceId, sessionId);
      if (!session) return [];
      const messages = session.messages.flatMap<
        BlockSuitePresets.AIHistory['messages'][number]
      >(message =>
        message.role === 'user' || message.role === 'assistant'
          ? [{ ...message, role: message.role, streamObjects: undefined }]
          : []
      );
      return [{ ...session, messages }];
    },
    ids: async (workspaceId, docId) => {
      const sessions = await this.getSessions(workspaceId, docId);
      const lists = await Promise.all(
        sessions.map(session =>
          this.histories.chats(workspaceId, session.sessionId)
        )
      );
      return lists.flat();
    },
    cleanup: async (workspaceId, docId, sessionIds) => {
      await this.cleanupSessions({ workspaceId, docId, sessionIds });
    },
  };

  async forkChat(options: BlockSuitePresets.AIForkChatSessionOptions) {
    const source = await this.getSession(
      options.workspaceId,
      options.sessionId
    );
    const branch = await this.createSessionWithHistory({
      workspaceId: options.workspaceId,
      docId: options.docId,
      promptName: 'Chat With AFFiNE AI',
    });
    if (source) {
      branch.parentSessionId = source.sessionId;
      const through = source.messages.findIndex(
        message => message.id === options.latestMessageId
      );
      branch.messages = source.messages.slice(
        0,
        through === -1 ? undefined : through + 1
      );
    }
    return branch.sessionId;
  }

  reportLastAction(event: ActionEventType, host?: unknown) {
    if (this.lastAction && (!host || this.lastAction.options.host === host)) {
      this.actionEvents$.next({ ...this.lastAction, event });
    }
  }

  async executeAction(id: AIActionId, options: AIActionOptions) {
    const prompt = prompts[id];
    if (!prompt)
      throw new Error(
        'This action is unavailable for the selected text model.'
      );
    if (options.attachments?.length) {
      throw new Error(
        'This model integration accepts text only. Remove the attachments to continue.'
      );
    }
    const session =
      typeof options.sessionId === 'string' &&
      typeof options.workspaceId === 'string'
        ? await this.getSession(options.workspaceId, options.sessionId)
        : null;
    const input =
      options.input ??
      (options.retry && id !== 'chat' && this.lastEditorPrompt?.id === id
        ? this.lastEditorPrompt.input
        : '');
    if (id !== 'chat') this.lastEditorPrompt = { id, input };

    const messages: ModelMessage[] = [
      {
        role: 'system',
        content:
          id === 'translate' && typeof options.lang === 'string'
            ? `${prompt} Target language: ${options.lang}.`
            : id === 'changeTone' && typeof options.tone === 'string'
              ? `${prompt} Target tone: ${options.tone}.`
              : prompt,
      },
    ];
    const previous = session?.messages.slice() ?? [];
    if (options.retry && previous.at(-1)?.role === 'assistant') previous.pop();
    for (const message of previous) {
      if (message.role === 'user' || message.role === 'assistant') {
        messages.push({ role: message.role, content: message.content });
      }
    }
    if (input) messages.push({ role: 'user', content: input });
    if (messages.length === 1)
      throw new Error('Enter text to send to the model.');
    if (
      messages.reduce((size, message) => size + message.content.length, 0) >
      inputLimit
    ) {
      throw new Error(
        'The text is too long. Shorten the selection or start a new chat.'
      );
    }

    const { apiKey, signal } = this.service.connection(this.settings);
    const requestSignal = options.signal
      ? AbortSignal.any([signal, options.signal])
      : signal;
    const stream = localCompletion(
      this.settings,
      apiKey,
      messages,
      requestSignal
    );
    const event = { action: id, options, event: 'started' } as const;
    this.lastAction = event;
    this.actionEvents$.next(event);
    const events = this.actionEvents$;

    return {
      async *[Symbol.asyncIterator]() {
        let result = '';
        try {
          for await (const text of stream) {
            result += text;
            yield text;
          }
          requestSignal.throwIfAborted();
          if (session) {
            session.messages = [
              ...previous,
              ...(input ? [createMessage('user', input)] : []),
              createMessage('assistant', result),
            ].slice(-messageLimit);
            session.title ??= input.trim().slice(0, 70) || null;
            session.updatedAt = new Date().toISOString();
          }
          events.next({ ...event, event: 'finished' });
        } catch (error) {
          events.next({ ...event, event: 'error' });
          throw error;
        }
      },
    };
  }
}

function createMessage(
  role: 'user' | 'assistant',
  content: string
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
    attachments: null,
    scopeSnapshot: null,
    streamObjects: null,
  };
}
