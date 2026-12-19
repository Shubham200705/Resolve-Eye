import type { Metadata } from 'next';
import { AssistantChat } from '@/components/assistant/assistant-chat';
import { PageHeader } from '@/components/ui/misc';
import { requireSession } from '@/lib/auth';
import { isAiConfigured } from '@/lib/gemini';

export const metadata: Metadata = { title: 'AI assistant' };

export default async function AssistantPage() {
  const { profile } = await requireSession('/assistant');
  return (
    <>
      <PageHeader title="AI assistant" description="Powered by Google Gemini. Get help describing your problem and drafting a clear complaint." />
      <AssistantChat userName={profile.full_name.split(' ')[0]!} enabled={isAiConfigured()} />
    </>
  );
}
