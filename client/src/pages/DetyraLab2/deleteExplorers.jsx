import React, { useState, useEffect } from 'react';

const DeleteExplorers = () => {
  const [explorers, setExplorers] = useState([]);
  const [expeditions, setExpeditions] = useState([]);
  const [filteredExpeditions, setFilteredExpeditions] = useState([]);

  useEffect(() => {
    const fetchExplorers = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/explorers');
        const data = await response.json();
        setExplorers(data);
      } catch (error) {
        console.error('Error fetching explorers:', error);
      }
    };

    const fetchExpeditions = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/expeditions');
        const data = await response.json();
        setExpeditions(data);
      } catch (error) {
        console.error('Error fetching expeditions:', error);
      }
    };

    fetchExplorers();
    fetchExpeditions();
  }, []);

  useEffect(() => {
    const filtered = expeditions.filter(expedition => {
      const explorer = explorers.find(explorer => explorer.id === expedition.ExplorerId);
      return explorer && explorer.Nationality === 'shqiptare';
    });
    setFilteredExpeditions(filtered);
  }, [explorers, expeditions]);

  const deleteExplorer = async (id) => {
    try {
      const response = await fetch(`http://localhost:5000/api/explorers/${id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      // Remove the deleted explorer from the state
      setExplorers(explorers.filter(explorer => explorer.id !== id));
      // Also update the filtered expeditions
      setFilteredExpeditions(filteredExpeditions.filter(expedition => expedition.ExplorerId !== id));
    } catch (error) {
      console.error('There was a problem with the delete operation:', error);
    }
  };

  return (
    <div>
      <h1>Explorers</h1>
      <ul>
        {explorers.map((explorer) => (
          <li key={explorer.id}>
            {explorer.Name} - {explorer.Nationality}
            <button onClick={() => deleteExplorer(explorer.id)}>Delete</button>
          </li>
        ))}
      </ul>
      {/* <h1>Expeditions with Nationality "shqiptare"</h1>
      <ul>
        {filteredExpeditions.map((expedition) => (
          <li key={expedition.id}>
            {expedition.Destination} - Crew Size: {expedition.CrewSize} (Explorer ID: {expedition.ExplorerId})
          </li>
        ))}
      </ul> */}
    </div>
  );
};

export default DeleteExplorers;
