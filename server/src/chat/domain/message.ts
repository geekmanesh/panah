export interface MessageProps {
  id: string;
  roomId: string;
  senderId: number;
  sequence: number;
  clientId: string;
  body: string;
  createdAt: Date;
}

export class Message {
  private constructor(
    readonly id: string,
    readonly roomId: string,
    readonly senderId: number,
    readonly sequence: number,
    readonly clientId: string,
    readonly body: string,
    readonly createdAt: Date,
  ) {}

  static create(props: MessageProps): Message {
    return new Message(
      props.id,
      props.roomId,
      props.senderId,
      props.sequence,
      props.clientId,
      props.body,
      props.createdAt,
    );
  }
}
