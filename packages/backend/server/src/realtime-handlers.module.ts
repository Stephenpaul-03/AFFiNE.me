import { Module } from '@nestjs/common';

import { CommentRealtimeModule } from './core/comment';
import { WorkspaceRealtimeModule } from './core/workspaces';

@Module({
  imports: [WorkspaceRealtimeModule, CommentRealtimeModule],
})
export class ServerRealtimeHandlersModule {}
