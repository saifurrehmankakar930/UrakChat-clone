import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChatWindow } from '../components/ChatWindow';
import { Sidebar } from '../components/Sidebar';
import { useAppContext } from '../context/AppContext';

export function Home() {
  const { id: routeConvId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const {
    conversations,
    activeId,
    setActiveId,
    isStreaming,
    stopGenerating,
    setChatError,
  } = useAppContext();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    if (routeConvId && conversations.some((c) => c.id === routeConvId)) {
      if (activeId !== routeConvId) {
        setActiveId(routeConvId);
      }
    }
  }, [routeConvId, conversations, activeId, setActiveId]);

  const handleSelectConversation = (id: string) => {
    if (isStreaming) stopGenerating();
    setActiveId(id);
    setChatError(null);
    navigate(`/c/${encodeURIComponent(id)}`);
  };

  const handleNewChat = () => {
    if (isStreaming) stopGenerating();
    setActiveId(null);
    setChatError(null);
    navigate('/');
  };

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-[#F8FAFC] dark:bg-[#0B0F0E] text-[#17211D] dark:text-[#F8FAFC]">
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
      />

      <ChatWindow
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={() => setSidebarCollapsed(false)}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onConversationActivated={(id) => {
          if (routeConvId !== id) {
            navigate(`/c/${encodeURIComponent(id)}`, { replace: true });
          }
        }}
      />
    </div>
  );
}
