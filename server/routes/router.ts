import { Router } from 'express';
import { licensesRouter } from '../resources/licenses/router.ts';
import { accountsRouter } from '../resources/accounts/router.ts';
import { accountRegistrationRouter } from '../resources/accountRegistration/router.ts';
import { commonNamesRouter } from '../resources/commonNames/router.ts';
import { automationAccountsRouter } from '../resources/automationAccounts/automationAccounts.router.ts';
import { showroomDemoLicenses } from '../resources/showroomDemoLicenses/router.ts';
import { adyenRouter } from '../resources/adyen/router.ts';
import { dealersRouter } from '../resources/dealers/router.ts';
import { usersRouter } from '../resources/users/router.ts';
import { router as requestsRouter } from '../resources/requests.ts/router.ts';
import { dataChangeRequestsRouter } from '../resources/dataChangeRequests/router.ts';
import { testUserRouter } from '../resources/testUser/router.ts';
import { settingsRouter } from '../resources/settings/router.ts';
import { bulkStripeJobsRouter } from '../resources/bulkStripeJobs/router.ts';
import { debugRouter } from '../resources/debug/router.ts';


export const router = Router();


router.use('/licenses', licensesRouter);
router.use('/settings', settingsRouter);
router.use('/commonNames', commonNamesRouter);
router.use('/automationAccounts', automationAccountsRouter);
router.use('/showroomDemoLicenses', showroomDemoLicenses);
router.use('/accounts', accountsRouter);
router.use('/accountRegistration', accountRegistrationRouter);
router.use('/adyen', adyenRouter);
router.use('/dealers', dealersRouter);
router.use('/users', usersRouter);
router.use('/requests', requestsRouter);
router.use('/dataChangeRequests', dataChangeRequestsRouter);
router.use('/testUser', testUserRouter);
router.use('/bulkStripeJobs', bulkStripeJobsRouter);
router.use('/debug', debugRouter);