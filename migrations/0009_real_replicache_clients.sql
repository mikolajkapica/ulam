CREATE TABLE `replicache_clients` (
  `userId` text NOT NULL,
  `clientId` text NOT NULL,
  `lastMutationId` integer NOT NULL DEFAULT 0,
  `updatedAt` integer NOT NULL,
  PRIMARY KEY(`userId`, `clientId`),
  FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `replicache_clients_userId_idx` ON `replicache_clients` (`userId`);
