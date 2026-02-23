import { gql } from '@apollo/client';

export const SIGNUP = gql`
  mutation Signup($name: String!, $email: String!, $password: String!, $organisation: String) {
    signup(name: $name, email: $email, password: $password, organisation: $organisation) {
      token
      user { id name email organisation }
    }
  }
`;

export const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user { id name email organisation }
    }
  }
`;

export const GET_WORKERS = gql`
  query GetWorkers {
    workers {
      id name email phone nationality jobTitle visaType visaExpiry stage notes createdAt
      tasks { id title completed }
      documents { id name status }
    }
  }
`;

export const GET_WORKER = gql`
  query GetWorker($id: ID!) {
    worker(id: $id) {
      id name email phone nationality jobTitle visaType visaExpiry stage notes createdAt
      tasks { id title completed }
      documents { id name status }
    }
  }
`;

export const CREATE_WORKER = gql`
  mutation CreateWorker(
    $name: String!, $email: String, $phone: String,
    $nationality: String, $jobTitle: String, $visaType: String,
    $visaExpiry: String, $notes: String
  ) {
    createWorker(
      name: $name, email: $email, phone: $phone,
      nationality: $nationality, jobTitle: $jobTitle, visaType: $visaType,
      visaExpiry: $visaExpiry, notes: $notes
    ) {
      id name stage
    }
  }
`;

export const UPDATE_WORKER_STAGE = gql`
  mutation UpdateWorkerStage($id: ID!, $stage: String!) {
    updateWorkerStage(id: $id, stage: $stage) {
      id stage
    }
  }
`;

export const DELETE_WORKER = gql`
  mutation DeleteWorker($id: ID!) {
    deleteWorker(id: $id)
  }
`;

export const TOGGLE_TASK = gql`
  mutation ToggleTask($id: ID!) {
    toggleTask(id: $id) {
      id completed
    }
  }
`;

export const CREATE_TASK = gql`
  mutation CreateTask($workerId: ID!, $title: String!) {
    createTask(workerId: $workerId, title: $title) {
      id title completed
    }
  }
`;

export const UPDATE_DOCUMENT_STATUS = gql`
  mutation UpdateDocumentStatus($id: ID!, $status: String!) {
    updateDocumentStatus(id: $id, status: $status) {
      id status
    }
  }
`;

export const ASK_AI = gql`
  query AskAI($question: String!) {
    askAI(question: $question) {
      message
      suggestions
    }
  }
`;

export const GET_AI_INSIGHT = gql`
  query GetAIInsight($workerId: ID!) {
    getAIInsight(workerId: $workerId) {
      message
      suggestions
    }
  }
`;