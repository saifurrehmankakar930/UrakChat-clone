import express from 'express';
import { handleChatStream } from '../controllers/chatController.ts';
import {
  clearAllConversations,
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  updateConversation,
} from '../controllers/conversationController.ts';
import { getHealth, getModels } from '../controllers/modelController.ts';
import {
  handleUpload,
  uploadMiddleware,
} from '../controllers/uploadController.ts';

export function createApiRouter(chatLimiter: express.RequestHandler) {
  const router = express.Router();

  router.get('/health', getHealth);
  router.get('/models', getModels);

  router.get('/conversations', listConversations);
  router.post('/conversations', createConversation);
  router.delete('/conversations', clearAllConversations);
  router.get('/conversations/:id', getConversation);
  router.patch('/conversations/:id', updateConversation);
  router.delete('/conversations/:id', deleteConversation);

  router.post(
    '/upload',
    chatLimiter,
    uploadMiddleware.single('file'),
    handleUpload,
  );
  router.post('/chat', chatLimiter, handleChatStream);

  return router;
}
