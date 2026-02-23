import express from 'express';
import { ApolloServer } from 'apollo-server-express';
import dotenv from 'dotenv';
import typeDefs from './graphql/typedefs';
import resolvers from './graphql/resolvers';
import { getUser } from './middleware/auth';
import createTables from './db/schema';

dotenv.config();

const app = express();

const startServer = async () => {
  // Create database tables on startup
  await createTables();

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    context: ({ req }) => {
      const user = getUser(req);
      return { user };
    },
  });

  await server.start();
  server.applyMiddleware({ app: app as any, path: '/graphql' });

  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}/graphql`);
  });
};

startServer().catch(console.error);