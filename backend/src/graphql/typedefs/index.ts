import { gql } from 'apollo-server-express';

const typeDefs = gql`
  type User {
    id: ID!
    name: String!
    email: String!
    organisation: String
    createdAt: String
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Worker {
    id: ID!
    name: String!
    email: String
    phone: String
    nationality: String
    jobTitle: String
    visaType: String
    visaExpiry: String
    stage: String!
    notes: String
    tasks: [Task]
    documents: [Document]
    createdAt: String
    updatedAt: String
  }

  type Task {
    id: ID!
    workerId: ID!
    title: String!
    completed: Boolean!
    createdAt: String
  }

  type Document {
    id: ID!
    workerId: ID!
    name: String!
    status: String!
    createdAt: String
  }

  type AIInsight {
    message: String!
    suggestions: [String]
  }

  type Query {
    me: User
    workers: [Worker]
    worker(id: ID!): Worker
    getAIInsight(workerId: ID!): AIInsight
    askAI(question: String!): AIInsight
  }

  type Mutation {
    signup(name: String!, email: String!, password: String!, organisation: String): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    createWorker(
      name: String!
      email: String
      phone: String
      nationality: String
      jobTitle: String
      visaType: String
      visaExpiry: String
      notes: String
    ): Worker!
    updateWorkerStage(id: ID!, stage: String!): Worker!
    updateWorker(
      id: ID!
      name: String
      email: String
      phone: String
      nationality: String
      jobTitle: String
      visaType: String
      visaExpiry: String
      notes: String
    ): Worker!
    deleteWorker(id: ID!): Boolean!
    createTask(workerId: ID!, title: String!): Task!
    toggleTask(id: ID!): Task!
    createDocument(workerId: ID!, name: String!): Document!
    updateDocumentStatus(id: ID!, status: String!): Document!
  }
`;

export default typeDefs;