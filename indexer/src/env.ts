import z from "zod";
import dotenv from "dotenv";
dotenv.config();

const schema = z.object({
  PROCESSOR_NAME: z.string().default("my_processor"),
  APTOS_API_KEY: z.string(),
  INDEXER_GRPC_URL: z.string().default("grpc.testnet.aptoslabs.com:443"),
  STARTING_VERSION: z.string().default("7039030062"),
});

export default schema.parse(process.env);
