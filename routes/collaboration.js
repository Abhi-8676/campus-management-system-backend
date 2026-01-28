import express from 'express';
import {
  createCollaboration,
  getCollaboration,
  updateClubPermissions,
  updateClubRole,
  logContribution,
  approveContribution,
  getContributions,
  updateClubBudget,
  getCollaborationSummary,
  addClubToCollaboration,
  removeClubFromCollaboration
} from '../controllers/collaborationController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

// Collaboration Management
router.post('/', createCollaboration);
router.get('/events/:eventId', getCollaboration);

// Club Management within Collaboration
router.post('/:collaborationId/clubs', addClubToCollaboration);
router.delete('/:collaborationId/clubs/:clubId', removeClubFromCollaboration);
router.put('/:collaborationId/clubs/:clubId/role', updateClubRole);
router.put('/:collaborationId/clubs/:clubId/permissions', updateClubPermissions);
router.put('/:collaborationId/clubs/:clubId/budget', updateClubBudget);

// Contributions
router.post('/:collaborationId/contributions', logContribution);
router.get('/:collaborationId/contributions', getContributions);
router.put('/:collaborationId/contributions/:contributionId/approve', approveContribution);

// Analytics
router.get('/:collaborationId/summary', getCollaborationSummary);

export default router;