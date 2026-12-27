
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Send,
  ShieldCheck,
  FileText,
  Sparkles,
  Plus,
  MessageCircle,
  ChevronDown,
  LoaderCircle,
  ArrowUpRight,
  PanelLeftClose,
  Menu,
  Trash2,
  Pencil
} from 'lucide-react';
import './style.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const welcomeMessage = {
  role: 'assistant',
  text: 'Hello! Iâ€™m FinBase Support, your policy-grounded banking assistant. Ask me about fixed deposits, payments, cards, savings accounts, personal loans, or KYC. Iâ€™ll show the source documents behind my answers.',
  sources: []
};

const areas = [
  'Fixed deposits & wealth',
  'Payments, UPI & refunds',
  'Credit cards',
  'Savings & banking',
  'Personal loans',
  'KYC & security'
];

function createChat() {
  return {
    id: Date.now() + Math.random(),
    title: 'New chat',
    messages: [{ ...welcomeMessage }]
  };
}

function getFollowUps(question = '', answer = '', askedQuestions = []) {
  const q = question.toLowerCase();
  const evidence = answer.toLowerCase();

  let candidates = [];

  if (/kyc|document|identity|pan|aadhaar|verification/.test(q)) {
    candidates = [
      ['What happens if my KYC verification fails?', /fail|reject|unsuccessful/.test(evidence)],
      ['How can I update my KYC details?', /update|modify|change/.test(evidence)],
      ['Which documents are accepted for address verification?', /address|ovd|passport|driving license/.test(evidence)],
      ['Can I complete KYC through DigiLocker?', /digilocker|video kyc/.test(evidence)],
      ['Is an original physical PAN card required for Video KYC?', /physical pan|original pan|video kyc/.test(evidence)],
      ['What is the difference between Minimum KYC and Full KYC?', /minimum kyc|full kyc|limit/.test(evidence)],
      ['How long does KYC verification take?', /hours|days|verification/.test(evidence)],
      ['What should I do if my KYC details do not match?', /mismatch|identity|verification/.test(evidence)],
      ['When does my KYC need to be updated?', /renew|periodic|update/.test(evidence)],
      ['Can I open an account before completing full KYC?', /account|minimum kyc/.test(evidence)]
    ];
  } else if (/fd|fixed deposit|premature|withdrawal|interest rate/.test(q)) {
    candidates = [
      ['How is interest calculated on a fixed deposit?', /interest|rate|calculation/.test(evidence)],
      ['What happens when my FD reaches maturity?', /maturity|mature/.test(evidence)],
      ['Can I withdraw only part of my FD?', /withdraw|partial/.test(evidence)],
      ['Can I renew my FD automatically?', /renew|maturity/.test(evidence)],
      ['Are special FD rates available for senior citizens?', /senior citizen|interest rate/.test(evidence)],
      ['What penalty applies to premature FD closure?', /penalty|premature|withdrawal/.test(evidence)],
      ['How are FD interest payments made?', /interest|payment|payout/.test(evidence)],
      ['Can I use my FD as collateral for a loan?', /loan|collateral|lien/.test(evidence)]
    ];
  } else if (/upi|payment|refund|transaction|settlement/.test(q)) {
    candidates = [
      ['How can I check the status of a failed transaction?', /failed|status|transaction/.test(evidence)],
      ['What should I do if my refund is delayed?', /refund|reversal|days/.test(evidence)],
      ['How can I raise a UPI dispute?', /dispute|complaint|upi/.test(evidence)],
      ['What happens if money is debited but the merchant receives nothing?', /debit|merchant|failed/.test(evidence)],
      ['What are the UPI transaction limits?', /limit|upi|transaction/.test(evidence)],
      ['How can I report an unauthorised payment?', /unauthorised|fraud|report/.test(evidence)],
      ['How are payment disputes escalated?', /escalat|complaint/.test(evidence)],
      ['How can I track a refund?', /refund|tracking|status/.test(evidence)]
    ];
  } else if (/credit card|card|billing|statement|limit/.test(q)) {
    candidates = [
      ['How is the minimum amount due calculated?', /minimum amount|due|bill/.test(evidence)],
      ['What happens if I pay my credit card bill late?', /late|payment|penalty/.test(evidence)],
      ['How can I request a credit limit increase?', /limit|increase/.test(evidence)],
      ['What fees apply to cash withdrawals?', /cash|withdrawal|fee|charge/.test(evidence)],
      ['How can I dispute an incorrect card transaction?', /dispute|transaction/.test(evidence)],
      ['When is interest charged on card purchases?', /interest|purchase|billing/.test(evidence)],
      ['How do I report a lost or stolen card?', /lost|stolen|block/.test(evidence)],
      ['How can I understand my monthly card statement?', /statement|billing/.test(evidence)]
    ];
  } else if (/saving account|savings|banking|minimum balance/.test(q)) {
    candidates = [
      ['What happens if my account balance falls below the minimum?', /minimum balance|balance/.test(evidence)],
      ['Are there charges for account maintenance?', /charge|fee|maintenance/.test(evidence)],
      ['How can I update my registered mobile number?', /mobile|update|registered/.test(evidence)],
      ['What is the process for closing a savings account?', /close|closure|account/.test(evidence)],
      ['How do I report an unauthorised account transaction?', /unauthorised|fraud|transaction/.test(evidence)],
      ['What transaction limits apply to savings accounts?', /limit|transaction/.test(evidence)],
      ['How can I download my account statement?', /statement|account/.test(evidence)],
      ['What happens if my account becomes inactive?', /inactive|dormant/.test(evidence)]
    ];
  } else if (/loan|emi|salary|personal loan|repayment/.test(q)) {
    candidates = [
      ['How is my monthly EMI calculated?', /emi|interest|repayment/.test(evidence)],
      ['What documents are required for loan approval?', /document|kyc|approval/.test(evidence)],
      ['Can I repay my personal loan early?', /prepay|early|foreclose/.test(evidence)],
      ['What happens if an EMI payment fails?', /emi|payment|failed/.test(evidence)],
      ['How is the loan interest rate determined?', /interest|rate/.test(evidence)],
      ['Can I change my EMI repayment date?', /repayment|date|emi/.test(evidence)],
      ['What charges apply to loan prepayment?', /charge|prepayment|foreclosure/.test(evidence)],
      ['How can I check my loan application status?', /application|status|approval/.test(evidence)]
    ];
  } else {
    candidates = [
      ['Which policy document explains this in more detail?', true],
      ['Are there any exceptions to this policy?', true],
      ['What steps should I follow to resolve this issue?', true],
      ['What other conditions apply?', true],
      ['How can I contact the relevant support team?', true],
      ['What should I do if my issue remains unresolved?', true]
    ];
  }

  const normalize = value =>
    value.toLowerCase().replace(/[^a-z0-9]/g, '');

  const alreadyShown = new Set(
    askedQuestions.map(normalize)
  );

  alreadyShown.add(normalize(question));

  const relevant = candidates
    .filter(([text, matchesEvidence]) => matchesEvidence)
    .map(([text]) => text)
    .filter(text => !alreadyShown.has(normalize(text)));

  const remaining = candidates
    .map(([text]) => text)
    .filter(text =>
      !alreadyShown.has(normalize(text)) &&
      !relevant.includes(text)
    );

  return [...relevant, ...remaining].slice(0, 3);
}

function App() {
  const [conversations, setConversations] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem('finbase_chats') || '[]'
      );

      return saved.length ? saved : [createChat()];
    } catch {
      return [createChat()];
    }
  });

  const [activeId, setActiveId] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem('finbase_chats') || '[]'
      );

      return saved[0]?.id ?? null;
    } catch {
      return null;
    }
  });

  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState('Checking connection');
  const [expanded, setExpanded] = useState({});
  const [knowledgeOpen, setKnowledgeOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const end = useRef(null);
  const input = useRef(null);

  const activeChat =
    conversations.find(chat => chat.id === activeId) ||
    conversations[0];

  const messages = activeChat?.messages || [];

  useEffect(() => {
    localStorage.setItem(
      'finbase_chats',
      JSON.stringify(conversations)
    );
  }, [conversations]);

  useEffect(() => {
    async function checkHealth() {
      try {
        const response = await fetch(API + '/api/health');
        const data = await response.json();

        setHealth(
          data.status === 'ok'
            ? ''
            : 'API starting'
        );
      } catch {
        setHealth('Backend not connected');
      }
    }

    checkHealth();
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  function updateMessages(chatId, updater) {
    setConversations(previous =>
      previous.map(chat =>
        chat.id === chatId
          ? { ...chat, messages: updater(chat.messages) }
          : chat
      )
    );
  }

  function newChat() {
    const chat = createChat();

    setConversations(previous => [chat, ...previous]);
    setActiveId(chat.id);
    setQ('');
    setExpanded({});
  }

  function deleteChat(id) {
    const remaining = conversations.filter(
      chat => chat.id !== id
    );

    if (remaining.length === 0) {
      const fresh = createChat();

      setConversations([fresh]);
      setActiveId(fresh.id);
    } else {
      setConversations(remaining);

      if (activeId === id) {
        setActiveId(remaining[0].id);
      }
    }
  }


  function renameChat(id) {
    const chat = conversations.find(item => item.id === id);

    if (!chat) return;

    const newTitle = window.prompt(
      'Enter a new chat name:',
      chat.title
    );

    if (newTitle === null || !newTitle.trim()) return;

    setConversations(previous =>
      previous.map(item =>
        item.id === id
          ? { ...item, title: newTitle.trim() }
          : item
      )
    );
  }
  async function ask(value = q) {
    const question = value.trim();

    if (!question || busy || !activeChat) return;


const chatId = activeChat.id;
const previousMessages = [...messages];

// Check whether this is the first user question
// BEFORE adding the new message.
const isFirstQuestion = !previousMessages.some(
  message => message.role === 'user'
);

setQ('');

setConversations(previous =>
  previous.map(chat => {
    if (chat.id !== chatId) return chat;

    return {
      ...chat,

      title: isFirstQuestion
        ? question.slice(0, 38) +
          (question.length > 38 ? 'â€¦' : '')
        : chat.title,

      messages: [
        ...chat.messages,
        { role: 'user', text: question }
      ]
    };
  })
);
    setBusy(true);

    try {
      const history = previousMessages
        .filter(message =>
          message.role === 'user' ||
          message.role === 'assistant'
        )
        .slice(-8)
        .map(message => ({
          role: message.role,
          content: message.text
        }));

      const response = await fetch(API + '/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          question,
          history
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || 'Request failed'
        );
      }

      const askedQuestions = previousMessages.flatMap(
        message => [
          ...(message.followUps || []),
          ...(message.role === 'user' ? [message.text] : [])
        ]
      );

      updateMessages(chatId, current => [
        ...current,
        {
          role: 'assistant',
          text: data.answer,
          sources: data.sources || [],
          mode: data.mode,
          confidence: data.confidence,
          disclaimer: data.disclaimer,
          followUps: getFollowUps(
            question,
            data.answer,
            askedQuestions
          )
        }
      ]);
    } catch (error) {
      updateMessages(chatId, current => [
        ...current,
        {
          role: 'assistant',
          text: `I couldn't reach the support service. ${error.message}. Make sure the backend is running at ${API}.`,
          sources: [],
          error: true
        }
      ]);
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  return (
    <div className="app">

      {sidebarOpen && (
        <aside className="sidebar">

          <div className="brand">
            <div className="brandmark">F</div>
            <div>
              <b>finbase</b>
              <small>FINANCIAL SERVICES</small>
            </div>
          </div>

          <button className="newchat" onClick={newChat}>
            <Plus size={18} />
            New chat
          </button>

          <div className="history-heading">
            CHAT HISTORY
          </div>

          <div className="history-list">
            {conversations.map(chat => (
              <div
                className={`history-item ${
                  chat.id === activeId ? 'selected' : ''
                }`}
                key={chat.id}
              >
                <button
                  className="history-select"
                  onClick={() => {
                    if (!busy) {
                      setActiveId(chat.id);
                      setExpanded({});
                    }
                  }}
                  title={chat.title}
                >
                  <MessageCircle size={16} />
                  <span>{chat.title}</span>
                </button>

                <button
                  className="history-rename"
                  title="Rename conversation"
                  onClick={() => renameChat(chat.id)}
                >
                  <Pencil size={14} />
                </button>

                <button
                  className="history-delete"
                  title="Delete conversation"
                  onClick={() => deleteChat(chat.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="sidebar-bottom">

            <div className="knowledge-menu">

              <button
                className="knowledge-toggle"
                onClick={() =>
                  setKnowledgeOpen(open => !open)
                }
                aria-expanded={knowledgeOpen}
              >
                <span>
                  <FileText size={18} />
                  Knowledge Base
                </span>

                <ChevronDown
                  size={17}
                  className={knowledgeOpen ? 'rotate' : ''}
                />
              </button>

              {knowledgeOpen && (
                <div className="knowledge-list">
                  {areas.map(area => (
                    <div className="knowledge" key={area}>
                      <span className="dot" />
                      {area}
                    </div>
                  ))}
                </div>
              )}

            </div>

            <div className="secure">
              <ShieldCheck size={19} />

              <div>
                <b>Grounded answers</b>
                <small>
                  Responses cite FinBase policy sources
                </small>
              </div>
            </div>

            <div className="version">
              FINBASE SUPPORT Â· BETA
            </div>

          </div>
        </aside>
      )}

      <main className="main">

        <header>

          <div className="header-left">

            <button
              className="sidebar-toggle"
              onClick={() =>
                setSidebarOpen(open => !open)
              }
              title="Toggle sidebar"
            >
              {sidebarOpen
                ? <PanelLeftClose size={19} />
                : <Menu size={20} />
              }
            </button>

            <div className="mobilebrand">
              <div className="brandmark">F</div>
              <b>finbase</b>
            </div>

            <div className="crumb">
              Support workspace
              <span>/</span>
              <b>Policy assistant</b>
            </div>

          </div>

          <div className="status">
            <i
              className={
                health.includes('connected') ? 'good' : ''
              }
            />
            {health}
          </div>

        </header>

        <section className="chat-wrap">

          {messages.length <= 1 && (
            <div className="intro">

              <div className="eyebrow">
                <Sparkles size={15} />
                FINBASE AI ASSISTANT
              </div>

              <h1>
                Banking clarity,
                <br />
                <em>grounded in policy.</em>
              </h1>

              <p>
                Get clear answers from FinBase's official
                product and operations documents, with
                references you can verify.
              </p>

              <div className="trust">
                <span>
                  <ShieldCheck size={16} />
                  Policy-grounded
                </span>

                <span>
                  <FileText size={16} />
                  Source citations
                </span>

                <span>No unsupported claims</span>
              </div>

            </div>
          )}

          <div className="thread">

            {messages.map((message, index) => (

              <div
                className={`message ${message.role}`}
                key={index}
              >

                <div className="avatar">
                  {message.role === 'assistant' ? 'F' : 'Y'}
                </div>

                <div className="bubble-wrap">

                  <div className="speaker">

                    {message.role === 'assistant'
                      ? 'FINBASE ASSISTANT'
                      : 'YOU'
                    }

                    {message.mode && (
                      <span className="mode">
                        {message.mode === 'extractive'
                          ? 'EVIDENCE SUMMARY'
                          : message.mode === 'abstained'
                            ? 'ABSTAINED'
                            : 'AI RESPONSE'
                        }
                      </span>
                    )}

                  </div>

                  <div
                    className={`bubble ${
                      message.error ? 'error' : ''
                    }`}
                  >
                    {message.text}
                  </div>

                  {message.sources?.length > 0 && (

                    <div className="sources">

                      <button
                        className="source-toggle"
                        onClick={() =>
                          setExpanded(old => ({
                            ...old,
                            [index]: !old[index]
                          }))
                        }
                      >

                        <span>
                          <FileText size={16} />

                          {message.sources.length} source
                          {message.sources.length > 1 ? 's' : ''}
                          {' '}used
                        </span>

                        <ChevronDown
                          size={17}
                          className={
                            expanded[index] ? 'rotate' : ''
                          }
                        />

                      </button>

                      {expanded[index] &&
                        message.sources.map(source => (

                          <div
                            className="source-card"
                            key={source.id}
                          >

                            <div className="source-head">

                              <span className="source-num">
                                {String(source.id).padStart(2, '0')}
                              </span>

                              <div>
                                <b>{source.document}</b>

                                <small>
                                  {source.file} Â· Page {source.page}
                                </small>
                              </div>

                              <span className="relevance">
                                {Math.round(
                                  source.relevance * 100
                                )}%
                              </span>

                            </div>

                            <p>{source.excerpt}</p>

                            <div className="source-foot">
                              {source.section}
                              <span>{source.document_code}</span>
                            </div>

                          </div>

                        ))
                      }

                    </div>
                  )}

                  {message.disclaimer && (
                    <div className="disclaimer">
                      {message.disclaimer}
                    </div>
                  )}

                  {message.followUps?.length > 0 && (

                    <div className="followups">

                      <div className="followup-heading">
                        RELATED QUESTIONS
                      </div>

                      {message.followUps.map((question, i) => (

                        <button
                          key={i}
                          className="followup-button"
                          disabled={busy}
                          onClick={() => ask(question)}
                        >
                          {question}
                          <ArrowUpRight size={16} />
                        </button>

                      ))}

                    </div>
                  )}

                </div>
              </div>

            ))}

            {busy && (

              <div className="message assistant">

                <div className="avatar">F</div>

                <div className="bubble-wrap">

                  <div className="speaker">
                    FINBASE ASSISTANT
                  </div>

                  <div className="bubble loading">
                    <LoaderCircle size={18} />
                    Searching policy documents and checking evidenceâ€¦
                  </div>

                </div>
              </div>

            )}

            <div ref={end} />

          </div>

          {messages.length === 1 && (

            <div className="suggestions">

              <div className="suggest-title">
                TRY ASKING
              </div>

              <div className="suggest-grid">

                {[
                  'What is the premature withdrawal penalty for an FD?',
                  'How long does a failed UPI payment take to reverse?',
                  'What KYC documents are accepted?',
                  'What is the minimum salary for a personal loan?'
                ].map(question => (

                  <button
                    key={question}
                    onClick={() => ask(question)}
                  >
                    {question}
                    <ArrowUpRight size={16} />
                  </button>

                ))}

              </div>
            </div>

          )}

          <div className="composer">

            <div className="inputbox">

              <textarea
                ref={input}
                rows="1"
                value={q}
                onChange={event => setQ(event.target.value)}
                onKeyDown={event => {
                  if (
                    event.key === 'Enter' &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();
                    ask();
                  }
                }}
                placeholder="Ask FinBase about products or policies..."
              />

              <button
                className="send"
                disabled={!q.trim() || busy}
                onClick={() => ask()}
              >
                <Send size={18} />
              </button>

            </div>

            <div className="composer-note">

              <span>
                AI can make mistakes. Verify important details
                against cited policy documents.
              </span>

              <span>
                ENTER TO SEND Â· SHIFT + ENTER FOR NEW LINE
              </span>

            </div>

          </div>

        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);


