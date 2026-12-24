import express from 'express';
import ApplicantListController from '../controllers/applicantlist.controller.js';
import cvHook from '../cv-matching/src/applyHook.js';   // NEW

const { scoreAfterApply } = cvHook;                      // NEW
const ApplicantListRouter = express.Router();

ApplicantListRouter.post('/', scoreAfterApply, ApplicantListController.createApplicantList);

ApplicantListRouter.get('/', ApplicantListController.getApplicantLists);

ApplicantListRouter.get('/:id', ApplicantListController.getApplicantListById);

ApplicantListRouter.get('/job/:JobPostID', ApplicantListController.getApplicantListByJobPostID);

ApplicantListRouter.get('/getselected/:JobPostID', ApplicantListController.getSelectedApplicants);


ApplicantListRouter.put('/:id', ApplicantListController.updateApplicantList);

ApplicantListRouter.delete('/:id', ApplicantListController.deleteApplicantList);

export default ApplicantListRouter;
