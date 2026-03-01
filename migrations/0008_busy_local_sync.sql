CREATE TABLE `applied_mutations` (
  `userId` text NOT NULL,
  `deviceId` text NOT NULL,
  `mutationId` text NOT NULL,
  `appliedAt` integer NOT NULL,
  PRIMARY KEY(`userId`, `deviceId`, `mutationId`),
  FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `applied_mutations_userId_idx` ON `applied_mutations` (`userId`);
