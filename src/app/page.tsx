import { loadAllData } from '@/lib/data-loader';
import { PortfolioTabs } from '@/components/portfolio-tabs';
import { Sidebar } from '@/components/sidebar';
import { ChatbotModal } from '@/components/ChatbotModal';

export default async function Home() {
  const data = await loadAllData();

  return (
    <div className="min-h-screen lg:flex">
      {/* The background and border live on the scroll container itself, so
          they cover the whole scrollable height however tall the content is. */}
      <aside className="thin-scroll border-b border-border bg-muted lg:fixed lg:inset-y-0 lg:left-0 lg:w-[340px] lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <Sidebar data={data.intro} />
      </aside>

      <main className="min-w-0 flex-1 lg:ml-[340px]">
        <div className="mx-auto max-w-5xl px-6 py-10 sm:px-10 lg:px-14 lg:py-14">
          <PortfolioTabs data={data} />
        </div>
      </main>

      <ChatbotModal />
    </div>
  );
}
