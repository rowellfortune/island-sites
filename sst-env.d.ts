/* Hand-written stub. `sst install` / `sst dev` regenerates this file with exact types. */
import "sst";
declare module "sst" {
  export interface Resource {
    Table: { name: string; type: "sst.aws.Dynamo" };
    Sites: { name: string; type: "sst.aws.Bucket" };
    GenerateQueue: { url: string; type: "sst.aws.Queue" };
    AnthropicKey: { value: string; type: "sst.sst.Secret" };
  }
}
export {};
